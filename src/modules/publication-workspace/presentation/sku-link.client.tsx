"use client";

import { Button, Input, Modal, Tag, Typography, message } from "antd";
import { useState } from "react";
import { findSkuVariantsAction } from "./sku-link.actions";
import { generateSku, isDuplicate, matchVariants, needsUpdate, type SkuRow } from "./sku-link";
import type { WorkspaceSaveAction } from "./publication-workspace-editor.client";
import styles from "./sku-link.module.css";

type Props = { initialId: string; onSave: WorkspaceSaveAction; onChanged: () => Promise<void> };

export function SkuLink({ initialId, onSave, onChanged }: Props) {
  const [ml, setMl] = useState(initialId);
  const [tn, setTn] = useState("");
  const [rows, setRows] = useState<SkuRow[]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"saving" | "loading" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [api, context] = message.useMessage();
  const changes = rows.filter(needsUpdate);
  const pending = changes.filter(row => row.tn?.sku === row.value.trim());
  const tnChanges = changes.filter(row => row.tn?.sku !== row.value.trim());
  const duplicates = new Set(rows.filter(row => isDuplicate(row, rows)).map(row => row.key));
  const pairs = rows.filter(row => row.ml && row.tn);

  function clear() {
    setRows([]);
    setError("");
    setTitle("");
  }

  async function search() {
    if (busy) return;
    clear();
    setBusy("loading");
    try {
      const result = await findSkuVariantsAction(ml.trim().toUpperCase(), tn.trim());
      if (!result.selection || !result.product) return setError(result.error ?? "No se encontraron datos.");
      const { selection, product } = result;
      const label = selection.type === "family" ? selection.familyName ?? selection.familyId : selection.publication.title;
      setTitle("ML · " + label + "   /   TN · " + product.name + " (#" + product.id + ")");
      setRows(matchVariants(selection, product.variants));
    } catch {
      setError("No se pudieron cargar las variantes.");
    } finally {
      setBusy(null);
    }
  }

  function edit(row: SkuRow, value: string) {
    setRows(prev => prev.map(entry => entry.key === row.key ? { ...entry, value } : entry));
  }

  async function save() {
    if (busy || !pending.length || pending.some(row => duplicates.has(row.key))) return;
    setBusy("saving");
    setError("");
    let saved = 0;
    try {
      const latest = await findSkuVariantsAction(ml.trim().toUpperCase(), tn.trim());
      if (!latest.selection || !latest.product) throw new Error("No se pudieron verificar las variantes.");
      const fresh = matchVariants(latest.selection, latest.product.variants);
      if (fresh.length !== rows.length || rows.some(row => !fresh.some(next =>
        next.key === row.key && next.tn?.id === row.tn?.id && next.tn?.sku === row.tn?.sku && next.ml?.sku === row.ml?.sku))) {
        throw new Error("El catálogo cambió. Volvé a buscar antes de guardar.");
      }
      for (const row of pending) {
        if (!row.ml || !row.tn || row.tn.sku !== row.value.trim()) continue;
        const sku = row.value.trim();
        const { target, stock, price } = row.ml;
        const current = { sku: row.ml.sku, stock, price };
        if (row.ml.sku !== sku) {
          const result = await onSave({ publicationId: target.itemId, target, current, draft: { ...current, sku } });
          if (!result.ok) throw new Error(result.message);
          if (result.confirmed.sku !== sku) throw new Error("ML no confirmó el SKU de " + target.itemId);
        }
        const updated: SkuRow = { ...row, ml: { ...row.ml, sku }, value: sku };
        setRows(prev => prev.map(item => item.key === row.key ? updated : item));
        saved++;
      }
      api.success("Variantes confirmadas: " + saved);
    } catch (err) {
      setError("Filas confirmadas: " + saved + ". " + (err instanceof Error ? err.message : "Guardado incompleto. Volvé a consultar los SKU."));
    } finally {
      setConfirm(false);
      setBusy(null);
      await onChanged();
    }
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
      <Button type="primary" htmlType="submit" disabled={!!busy} loading={busy === "loading"}>Buscar variantes</Button>
    </form>
    {error && <Typography.Text role="alert" type="danger">{error}</Typography.Text>}
    {title && <>
      <strong>{title}</strong>
      <div>{pairs.length} pares · {rows.length - pairs.length} sin vincular · {pending.length} para guardar en ML · {tnChanges.length} pendientes en TN</div>
      <div className={styles.footer}>
        <span>Tiendanube en consulta. Podés unificar en ML usando el SKU de TN. Para otros códigos, copiá los cambios pendientes.</span>
        {tnChanges.length > 0 && <Button onClick={async () => {
          const lines = tnChanges.map(row => [tn.trim(), row.tn?.id, row.tn?.color, row.tn?.size, row.value.trim()].join("\t"));
          try {
            await navigator.clipboard.writeText(["Producto TN\tVariante TN\tColor\tTalle\tSKU", ...lines].join("\n"));
            api.success("Cambios copiados. Todavía no se guardaron en Tiendanube.");
          } catch { api.error("No se pudo acceder al portapapeles."); }
        }}>Copiar pendientes de TN</Button>}
      </div>
      <div className={styles.scroll}>
        <table aria-label="Vinculación SKU">
          <thead><tr>{["Color", "Talle", "SKU ML", "SKU TN", "SKU unificado", "Estado"].map(name => <th key={name}>{name}</th>)}</tr></thead>
          <tbody>{rows.map(row => {
            const source = row.ml ?? row.tn;
            const paired = !!row.ml && !!row.tn;
            const duplicate = duplicates.has(row.key);
            const suggestion = generateSku(row);
            const status = row.ambiguous ? "Ambigua" : !paired ? "Sin coincidencia" : duplicate ? "Duplicado" :
              !row.value.trim() ? "Sin SKU" : !needsUpdate(row) ? "Iguales" : row.value.trim() === row.tn?.sku ? "Actualizar ML" :
              row.ml?.sku && row.tn?.sku && row.ml.sku !== row.tn.sku ? "Diferentes" : "Pendiente";
            const target = row.ml?.target;
            return <tr key={row.key}>
              <td>{source?.color || "—"}</td><td>{source?.size || "—"}</td>
              <td>{row.ml?.sku || "—"}<small>{target?.itemId}{target?.type === "legacy" && target.variationId ? " · " + target.variationId : ""}</small></td>
              <td>{row.tn?.sku && paired && row.tn.sku !== row.value ?
                <Button disabled={!!busy} size="small" type="link" title="Usar SKU de Tiendanube" onClick={() => edit(row, row.tn?.sku ?? "")}>{row.tn.sku}</Button> : row.tn?.sku || "—"}<small>{row.tn?.id}</small></td>
              <td>{paired ? <div className={styles.editor}>
                <Input aria-label={"SKU unificado " + row.key} placeholder="Ingresá el SKU" disabled={!!busy}
                  status={duplicate ? "error" : undefined} value={row.value} onChange={e => edit(row, e.target.value)} />
                {!row.value && suggestion && <Button disabled={!!busy} onClick={() => edit(row, suggestion)}>Generar SKU</Button>}
              </div> : "—"}</td>
              <td><Tag color={status === "Iguales" ? "green" : duplicate || row.ambiguous ? "red" : "orange"}>{status}</Tag></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
      <div className={styles.footer}>
        <span>Solo se guardan los pares que coinciden con el SKU de TN. No se cambian precios ni stock.</span>
        <Button type="primary" disabled={!!busy || !pending.length || pending.some(row => duplicates.has(row.key))}
          onClick={() => setConfirm(true)}>Guardar y unificar en ML</Button>
      </div>
    </>}
    <Modal title="Confirmar cambios de SKU" open={confirm} okText="Guardar y unificar" cancelText="Cancelar"
      onOk={save} confirmLoading={busy === "saving"} onCancel={() => { if (!busy) setConfirm(false); }}>
      <p>Solo se reemplazarán estos códigos en Mercado Libre.</p>
      {pending.map(row => <p key={row.key}>
        {row.ml?.color} · {row.ml?.size} · ML {row.ml?.sku || "—"} / TN {row.tn?.sku || "—"} → <strong>{row.value.trim()}</strong>
      </p>)}
    </Modal>
  </section>;
}
