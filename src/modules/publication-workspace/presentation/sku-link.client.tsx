"use client";

import { Button, Input, Modal, Tag, Typography, message } from "antd";
import { useRef, useState } from "react";
import { findSkuVariantsAction, saveTnSkuAction } from "./sku-link.actions";
import { mlVariantId, sameCatalog, isDuplicate, matchVariants, needsUpdate, type SkuRow } from "./sku-link";
import type { WorkspaceSaveAction } from "./publication-workspace-editor.client";
import styles from "./sku-link.module.css";

type Props = { initialId: string; onSave: WorkspaceSaveAction; onChanged: () => Promise<void> };

export function SkuLink({ initialId, onSave, onChanged }: Props) {
  const [ml, setMl] = useState(initialId);
  const [tn, setTn] = useState("");
  const [rows, renderRows] = useState<SkuRow[]>([]);
  const latest = useRef<SkuRow[]>([]);
  const queue = useRef(Promise.resolve());
  const [saving, setSaving] = useState<string[]>([]);
  const failed = useRef(new Set<string>());
  function setRows(next: SkuRow[] | ((prev: SkuRow[]) => SkuRow[])) {
    latest.current = typeof next === "function" ? next(latest.current) : next;
    renderRows(latest.current);
  }
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const busy = loading || saving.length > 0;
  const [confirm, setConfirm] = useState(false);
  const [api, context] = message.useMessage();
  const changes = rows.filter(needsUpdate);
  const pairs = rows.filter(row => row.ml && row.tn);

  function clear() {
    failed.current.clear();
    setRows([]);
    setError("");
    setTitle("");
  }

  async function search() {
    if (busy) return;
    clear();
    setLoading(true);
    try {
      const result = await findSkuVariantsAction(ml.trim().toUpperCase(), tn.trim());
      if (!result.selection || !result.product) return setError(result.error ?? "No se encontraron datos.");
      const { selection, product } = result;
      const label = selection.type === "family" ? selection.familyName ?? selection.familyId : selection.publication.title;
      setTitle("ML · " + label + "   /   TN · " + product.name + " (" + product.id + ")");
      setRows(matchVariants(selection, product.variants));
    } catch {
      setError("No se pudieron cargar las variantes.");
    } finally {
      setLoading(false);
    }
  }

  function run(id: string, task: () => Promise<void>) {
    setSaving(prev => [...prev, id]);
    queue.current = queue.current.then(async () => {
      setError("");
      try {
        await task();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Guardado sin confirmar. Volvé a consultar.");
      } finally {
        setSaving(prev => prev.filter(key => key !== id));
      }
    });
  }

  async function write(row: SkuRow, channel: "ml" | "tn", sku: string) {
    if (!sku) throw new Error("El SKU no puede quedar vacío.");
    if (isDuplicate(row, latest.current, sku)) throw new Error("Ese SKU ya está en otra variante.");
    if (channel === "ml" && row.ml) {
      const { target, stock, price, sku: old } = row.ml;
      const current = { sku: old, stock, price };
      const result = await onSave({ publicationId: target.itemId, target, current, draft: { ...current, sku } });
      if (!result.ok) throw new Error(result.message);
      if (result.confirmed.sku !== sku) throw new Error("ML no confirmó el SKU.");
    } else if (channel === "tn" && row.tn) {
      const result = await saveTnSkuAction(tn.trim(), row.tn.id, row.tn.sku, sku);
      if (!result.ok) throw new Error(result.message);
    } else throw new Error("Falta la variante.");
    setRows(prev => prev.map(entry => {
      if (entry.key !== row.key) return entry;
      if (channel === "ml" && entry.ml) return { ...entry, ml: { ...entry.ml, sku } };
      if (channel === "tn" && entry.tn) return { ...entry, tn: { ...entry.tn, sku } };
      return entry;
    }));
    if (channel === "ml") await onChanged();
  }

  function field(row: SkuRow, channel: "ml" | "tn") {
    const source = row[channel];
    if (!source) return "—";
    const code = source.sku ?? "";
    const id = channel + row.key;
    const label = channel.toUpperCase();
    return <input className={styles.sku} key={id + ":" + code + ":" + (row.tn?.id ?? "")}
      aria-label={"SKU " + label + " " + row.key} placeholder="Ingresá el SKU"
      defaultValue={code} readOnly={saving.includes(id) || saving.includes("copy")}
      onKeyDown={e => {
        if (e.key === "Escape") e.currentTarget.value = code;
        if (e.key === "Escape" || e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={event => {
        const input = event.currentTarget;
        if (input.readOnly) return;
        const value = input.value.trim();
        if (value === code) { input.value = code; return; }
        run(id, async () => {
          try {
            await write(row, channel, value);
            failed.current.delete(row.key);
            api.success("SKU " + label + " guardado");
          } catch (err) {
            input.value = code;
            failed.current.add(row.key);
            throw err;
          }
        });
      }} />;
  }

  function unify(key?: string) {
    setConfirm(false);
    run("copy", async () => {
      const current = latest.current;
      const batch = current.filter(row => (!key || row.key === key) && needsUpdate(row));
      if (!batch.length) return;
      if (batch.some(row => failed.current.has(row.key))) throw new Error("Revisá el guardado anterior o volvé a buscar antes de unificar.");
      const result = await findSkuVariantsAction(ml.trim().toUpperCase(), tn.trim());
      if (!result.selection || !result.product ||
        !sameCatalog(current, matchVariants(result.selection, result.product.variants))) {
        throw new Error("No se pudo verificar el catálogo actual. Volvé a buscar.");
      }
      for (const row of batch) {
        if (row.ml?.sku) await write(row, "tn", row.ml.sku.trim());
      }
      api.success("SKU copiados de ML a Tiendanube: " + batch.length);
    });
  }

  return <section className={styles.panel}>
    {context}
    <form className={styles.filters} onSubmit={event => { event.preventDefault(); void search(); }}>
      <label>Mercado Libre
        <Input placeholder="Family ID, MLA o MLAU" required disabled={!!busy} value={ml} onChange={e => { clear(); setMl(e.target.value); }} />
      </label>
      <label>Tiendanube
        <Input placeholder="ID general del producto" inputMode="numeric" required disabled={!!busy} value={tn} onChange={e => { clear(); setTn(e.target.value); }} />
      </label>
      <Button type="primary" htmlType="submit" disabled={!!busy} loading={loading}>Buscar variantes</Button>
    </form>
    {error && <Typography.Text role="alert" type="danger">{error}</Typography.Text>}
    {title && <>
      <strong>{title}</strong>
      <div>{pairs.length} pares · {rows.length - pairs.length} sin vincular · {changes.length} para unificar {busy && "· Guardando…"}</div>
      <span>Cada SKU se guarda al salir del campo o pulsar Enter. Unificar copia el SKU de ML a Tiendanube.</span>
      <div className={styles.scroll}>
        <table aria-label="Vinculación SKU">
          <thead><tr>{["Color", "Talle", "ID variante ML", "ID variante TN", "SKU ML", "SKU TN", "Acción", "Estado"].map(name => <th key={name}>{name}</th>)}</tr></thead>
          <tbody>{rows.map(row => {
            const paired = !!row.ml && !!row.tn;
            const duplicate = isDuplicate(row, rows);
            const status = row.ambiguous ? "Ambigua" : !paired ? "Sin coincidencia" : duplicate ? "Duplicado" :
              !row.ml?.sku?.trim() ? "Sin SKU ML" : needsUpdate(row) ? "Diferentes" : "Iguales";
            const reason = !paired ? "Falta una variante única del mismo color y talle en ambos canales" :
              duplicate ? "El SKU figura en otra variante" : !row.ml?.sku?.trim() ? "Falta el SKU de ML" :
              needsUpdate(row) ? "Reemplazar el SKU de TN por el de ML" : "Los SKU ya coinciden";
            return <tr key={row.key}>
              <td>{row.ml?.color || row.tn?.color || "—"}</td>
              <td>{row.ml?.size || row.tn?.size || "—"}</td>
              <td>{mlVariantId(row) ?? "—"}</td>
              <td>{row.tn?.id ?? "—"}</td>
              <td>{field(row, "ml")}</td>
              <td>{field(row, "tn")}</td>
              <td title={reason}>
                <Button type="primary" size="small" disabled={loading || saving.includes("copy") || duplicate || !needsUpdate(row)}
                  onClick={() => unify(row.key)}>Unificar</Button>
              </td>
              <td><Tag color={status === "Iguales" ? "green" : duplicate || row.ambiguous ? "red" : "orange"}>{status}</Tag></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <div className={styles.footer}>
        <span>Podés mantener códigos distintos. Unificar solo modifica Tiendanube.</span>
        <Button type="primary" disabled={busy || !changes.length || changes.some(row => isDuplicate(row, rows))}
          onClick={() => setConfirm(true)}>Unificar todos ({changes.length})</Button>
      </div>
    </>}
    <Modal title="Copiar los SKU de Mercado Libre a Tiendanube" open={confirm}
      okText="Unificar todos" cancelText="Cancelar" onOk={() => unify()} onCancel={() => setConfirm(false)}>
      {changes.map(row => <p key={row.key}>
        {row.tn?.color} · {row.tn?.size} · {row.tn?.id} · {row.tn?.sku || "—"} → <strong>{row.ml?.sku}</strong>
      </p>)}
    </Modal>
  </section>;
}
