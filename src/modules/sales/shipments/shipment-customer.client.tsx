"use client";

import { useEffect, useState } from "react";
import local from "./shipments-daily.module.css";

type Customer = { buyerName: string | null; recipientName: string | null };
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
        return { status: "done", customer: { buyerName: data.buyerName, recipientName: data.recipientName } };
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

/** Recupera el nombre faltante sin bloquear los productos ni el resto del envío. */
export function ShipmentCustomer({ buyerName, recipientName, orderId }: { buyerName: string; recipientName: string | null; orderId: string | null }) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const initialName = buyerName.trim() || recipientName?.trim();
  const canLookup = Boolean(orderId && /^[1-9]\d{0,39}$/.test(orderId));
  const loading = !initialName && canLookup && result === null;

  useEffect(() => {
    if (initialName || !canLookup || !orderId) return;
    let cancelled = false;
    void lookup(orderId).then(value => { if (!cancelled) setResult(value); });
    return () => { cancelled = true; };
  }, [initialName, canLookup, orderId, attempt]);

  const loaded = result?.status === "done" ? result.customer : null;
  const buyer = buyerName.trim() || loaded?.buyerName?.trim();
  const recipient = recipientName?.trim() || loaded?.recipientName?.trim();
  return <div className={local.customer} aria-busy={loading}>
    <span>{!buyer && recipient ? "Destinatario:" : "Cliente:"}</span>
    {loading ? <span className={local.customerSkeleton} role="status" aria-label="Cargando nombre del cliente" /> :
      buyer || recipient ? <strong>{buyer || recipient}</strong> :
      <><span>{result?.status === "error" ? "No se pudo consultar" : "Nombre no informado"}</span>
        {canLookup ? <button type="button" className={local.photoRetry} onClick={() => { setResult(null); setAttempt(value => value + 1); }}>Reintentar</button> : null}</>}
  </div>;
}
