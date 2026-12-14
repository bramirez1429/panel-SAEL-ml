"use client";

import { useEffect, useState } from "react";
import local from "./shipments-daily.module.css";

type Customer = { buyerName: string | null; recipientName: string | null; buyerNickname: string | null };
type Result = { status: "done"; customer: Customer } | { status: "error" };
const inflight = new Map<string, Promise<Result>>();
const waiting: Array<() => void> = [];
let active = 0;

async function acquire() {
  if (active < 4) { active++; return; }
  await new Promise<void>(resolve => waiting.push(resolve));
}
function release() {
  const next = waiting.shift();
  if (next) next();
  else active--;
}
async function request(orderId: string): Promise<Result> {
  await acquire();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch("/api/sales/shipments/customer?" + new URLSearchParams({ orderId }), { cache: "no-store", signal: AbortSignal.timeout(22000) });
        if (!response.ok || response.redirected) throw new Error("Customer lookup failed");
        const data: unknown = await response.json();
        if (!data || typeof data !== "object" || !("buyerName" in data) || !("recipientName" in data)) throw new Error("Invalid customer");
        if ((data.buyerName !== null && typeof data.buyerName !== "string") || (data.recipientName !== null && typeof data.recipientName !== "string")) throw new Error("Invalid customer");
        const buyerNickname = "buyerNickname" in data && typeof data.buyerNickname === "string" ? data.buyerNickname : null;
        return { status: "done", customer: { buyerName: data.buyerName, recipientName: data.recipientName, buyerNickname } };
      } catch { if (attempt === 1) return { status: "error" }; }
    }
    return { status: "error" };
  } finally { release(); }
}
function lookup(orderId: string) {
  const existing = inflight.get(orderId);
  if (existing) return existing;
  const pending = request(orderId).finally(() => inflight.delete(orderId));
  inflight.set(orderId, pending);
  return pending;
}

/** Recupera nombre y usuario faltantes sin bloquear el resto del envío. */
export function ShipmentCustomer({ buyerName, buyerNickname, recipientName, orderId }: { buyerName: string; buyerNickname: string; recipientName: string | null; orderId: string | null }) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const initialNickname = buyerNickname.trim();
  const realName = (name: string | null | undefined, nickname: string | null | undefined) => {
    const value = name?.trim();
    return value && value.toLocaleLowerCase() !== nickname?.trim().toLocaleLowerCase() ? value : undefined;
  };
  const initialName = realName(buyerName, initialNickname) || realName(recipientName, initialNickname);
  const canLookup = Boolean(orderId && /^[1-9]\d{0,39}$/.test(orderId));
  const needsLookup = !initialName || !initialNickname;
  const loading = needsLookup && canLookup && result === null;

  useEffect(() => {
    if (!needsLookup || !canLookup || !orderId) return;
    let cancelled = false;
    void lookup(orderId).then(value => { if (!cancelled) setResult(value); });
    return () => { cancelled = true; };
  }, [needsLookup, canLookup, orderId, attempt]);

  const loaded = result?.status === "done" ? result.customer : null;
  const nickname = initialNickname || loaded?.buyerNickname?.trim();
  const buyer = realName(buyerName, nickname) || realName(loaded?.buyerName, nickname);
  const recipient = realName(recipientName, nickname) || realName(loaded?.recipientName, nickname);
  const failed = result?.status === "error";
  return <div className={local.customerDetails} aria-busy={loading}>
    <div className={local.customer}>
      <span>{!buyer && recipient ? "Destinatario:" : "Cliente:"}</span>
      {buyer || recipient ? <strong>{buyer || recipient}</strong> : loading ? <span className={local.customerSkeleton} role="status" aria-label="Cargando nombre del cliente" /> : <span>{failed ? "No se pudo consultar" : "Nombre no informado"}</span>}
    </div>
    <div className={local.customer}>
      <span>Usuario:</span>
      {nickname ? <strong className={local.customerNickname}>{nickname}</strong> : loading ? <span className={local.customerSkeleton} role="status" aria-label="Cargando usuario de Mercado Libre" /> : <span>{failed ? "No se pudo consultar" : "Usuario no informado"}</span>}
    </div>
    {!loading && canLookup && (!buyer && !recipient || !nickname) ? <button type="button" className={local.photoRetry} onClick={() => { setResult(null); setAttempt(value => value + 1); }}>Reintentar</button> : null}
  </div>;
}
