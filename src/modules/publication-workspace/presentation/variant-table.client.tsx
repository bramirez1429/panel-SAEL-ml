"use client";

import { Button, Input, InputNumber, Modal, Switch, Tag, Typography, message } from "antd";
import { DownOutlined, EditOutlined, ThunderboltOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { resolvePublicationSize } from "@/shared/lib/publication-size";
import { generatePublicationSku } from "@/shared/lib/publication-sku";
import { compareSizes } from "@/modules/publications/presentation/publication-variant-row";
import type { TiendanubeProductByMl } from "@/modules/tiendanube/domain/tiendanube-replication.model";
import type { PublicationWorkspaceItem as Item } from "../domain/publication-workspace.model";
import { parseVariantPrice, type GetTiendanubeProductByMlAction, type WorkspaceSaveAction, type WorkspaceStatusAction } from "./publication-workspace-editor.client";
import { PublicationWorkspacePromotions } from "./publication-workspace-promotions.client";
import styles from "./variant-table.module.css";

type Props = {
  editing: boolean;
  setEditing: (open: boolean) => void;
  items: readonly Item[];
  familyId: string;
  disabled: boolean;
  onSave: WorkspaceSaveAction;
  onStatusChange: WorkspaceStatusAction;
  onChanged: () => Promise<void>;
  lookup?: GetTiendanubeProductByMlAction;
};

const base = (item: Item) => item.standardPrice ?? item.price;
const money = (value: number | null | undefined) => value == null ? "—" : "$ " + value.toLocaleString("es-AR");
function initial(item: Item) {
  return { sku: item.sku ?? "", stock: item.stock as number | null, price: String(base(item) ?? ""), status: item.status };
}
type Draft = ReturnType<typeof initial>;

function changes(item: Item, draft: Draft) {
  const current = { sku: item.sku?.trim() || null, stock: item.stock, price: base(item) };
  const sku = draft.sku.trim() || null;
  const price = draft.price === String(current.price ?? "") ? current.price : parseVariantPrice(draft.price);
  if (!sku && current.sku) throw new Error("El SKU no puede quedar vacío.");
  if (draft.stock === null || !Number.isSafeInteger(draft.stock) || draft.stock < 0) throw new Error("Revisá el stock.");
  if (price === null && (draft.price || current.price !== null)) throw new Error("Revisá el precio.");
  return { current, draft: { sku, stock: draft.stock, price } };
}

export function VariantTable({ editing, setEditing, items, familyId, disabled, onSave, onStatusChange, onChanged, lookup }: Props) {
  const [saving, setSaving] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, Partial<Draft>>>({});
  const [promotion, setPromotion] = useState<string>();
  const [api, context] = message.useMessage();
  const selected = items.find(item => item.itemId === promotion);
  const ordered = [...items].sort((a, b) => compareSizes(resolvePublicationSize(a), resolvePublicationSize(b)));
  const pending = items.filter(item => drafts[item.itemId]);
  const locked = disabled || saving;
  const edit = (id: string, patch: Partial<Draft>) =>
    setDrafts(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  async function save() {
    if (locked || !pending.length) return;
    let id = "";
    let attempted = false;
    setSaving(true);
    try {
      const batch = pending.map(item => {
        id = item.itemId;
        const values = { ...initial(item), ...drafts[id] };
        return { item, values, ...changes(item, values) };
      });
      for (const { item, values, current, draft } of batch) {
        id = item.itemId;
        const target = { type: "family" as const, familyId, itemId: id };
        const fields = (["price", "stock", "sku"] as const).filter(key => draft[key] !== current[key]);
        if (fields.length) {
          attempted = true;
          const result = await onSave({ publicationId: id, target, current, draft });
          if (!result.ok) throw new Error(result.message);
          if (fields.some(key => result.confirmed[key] !== draft[key])) throw new Error("Mercado Libre no confirmó todos los campos.");
        }
        if (values.status !== item.status && (values.status === "active" || values.status === "paused")) {
          attempted = true;
          const result = await onStatusChange({ publicationId: id, target, status: values.status });
          if (!result.ok) throw new Error(result.message);
          if (result.confirmed !== values.status) throw new Error("Estado sin confirmar.");
        }
        const done = id;
        setDrafts(prev => {
          const next = { ...prev };
          delete next[done];
          return next;
        });
      }
      setEditing(false);
      api.success(attempted ? "Cambios confirmados en Mercado Libre." : "Sin cambios.");
    } catch (error) {
      api.error(id + " · " + (error instanceof Error ? error.message : "No se pudo guardar.") + (attempted ? " Revisá los cambios parciales antes de reintentar." : ""), 8);
    } finally {
      try { if (attempted) await onChanged(); } finally { setSaving(false); }
    }
  }

  return (
    <section className={styles.panel}>
      {context}
      <div className={styles.toolbar}>
        <small>Mercado Libre · Tiendanube en modo consulta</small>
        {editing ? <>
          <Button disabled={saving} onClick={() => { setEditing(false); setDrafts({}); }}>Cancelar</Button>
          <Button type="primary" disabled={disabled || !pending.length} loading={saving} onClick={save}>Guardar en ML</Button>
        </> : <Button disabled={locked} icon={<EditOutlined />} onClick={() => setEditing(true)}>Editar tabla</Button>}
      </div>
      <div className={styles.scroll}>
        <table aria-label="Variantes por talle">
          <thead><tr>{["Talle", "SKU ML", "Canal", "Stock", "Precio base", "Precio actual", "Promoción", "Cuotas", "Vendidas", "Estado ML"].map(label => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>{ordered.map(item =>
            <VariantRows key={item.itemId} item={item} lookup={lookup}
              draft={{ ...initial(item), ...drafts[item.itemId] }} disabled={!editing || locked}
              onEdit={patch => edit(item.itemId, patch)} onPromotion={() => setPromotion(item.itemId)}
              promotionDisabled={locked || pending.length > 0} />
          )}</tbody>
        </table>
      </div>
      <Modal open={!!selected} destroyOnHidden title={"Promociones · " + selected?.itemId} width="90%" footer={null} onCancel={() => setPromotion(undefined)}>
        {selected && <PublicationWorkspacePromotions selection={{ type: "publication", publication: selected }} visualOrder={{}} onChanged={onChanged} />}
      </Modal>
    </section>
  );
}

type RowProps = {
  item: Item;
  draft: Draft;
  disabled: boolean;
  lookup?: GetTiendanubeProductByMlAction;
  onEdit: (patch: Partial<Draft>) => void;
  onPromotion: () => void;
  promotionDisabled: boolean;
};

function VariantRows({ item, draft, disabled, lookup, onEdit, onPromotion, promotionDisabled }: RowProps) {
  const [tn, setTn] = useState<TiendanubeProductByMl | null>();
  const id = item.itemId;
  const size = resolvePublicationSize(item);
  useEffect(() => {
    let active = true;
    if (!lookup) return;
    setTn(undefined);
    void lookup(id).then(result => {
      if (active) setTn(result.ok ? result.product : null);
    }).catch(() => { if (active) setTn(null); });
    return () => { active = false; };
  }, [id, lookup, item.sku, item.stock]);

  const sku = generatePublicationSku({ ...item, size });
  const label = !item.hasActivePromotion ? "Sin promoción" :
    item.promotionDiscountPercent ? item.promotionDiscountPercent + "% OFF" : "Promoción activa";
  const stockDiff = tn?.linked && tn.stock !== null && tn.stock !== draft.stock;
  const statusEnabled = ["active", "paused"].includes(draft.status);
  return <>
    <tr>
      <th rowSpan={2} scope="row" title={item.title}>
        <strong>{size ?? "—"}</strong>
        <Typography.Text copyable={{ text: id }} className={styles.id}>{id}</Typography.Text>
      </th>
      <td rowSpan={2}>
        <div className={styles.sku}>
          <Input size="small" aria-label={"SKU de " + id} readOnly={disabled} value={draft.sku} onChange={event => onEdit({ sku: event.target.value })} />
          {!disabled && sku && size && <Button size="small" icon={<ThunderboltOutlined />} title="Generar SKU" aria-label={"Generar SKU de " + id} onClick={() => onEdit({ sku })} />}
        </div>
      </td>
      <td><Tag color="gold">ML</Tag></td>
      <td><InputNumber size="small" aria-label={"Stock de " + id} style={{ width: 68 }} readOnly={disabled} controls={!disabled} min={0} precision={0} value={draft.stock} onChange={stock => onEdit({ stock })} /></td>
      <td><Input size="small" style={{ width: 108 }} prefix="$" aria-label={"Precio de " + id} readOnly={disabled} inputMode="decimal" value={draft.price} onChange={event => onEdit({ price: event.target.value })}/></td>
      <td><b>{money(item.price)}</b></td>
      <td><Button type="link" size="small" disabled={promotionDisabled} onClick={onPromotion}>{label}<DownOutlined /></Button></td>
      <td>{item.installmentLabel ?? "—"}</td>
      <td>{item.sold}</td>
      <td rowSpan={2}>
        <Switch aria-label={"Estado de " + id} checked={draft.status === "active"} disabled={disabled || !statusEnabled}
          onChange={checked => onEdit({ status: checked ? "active" : "paused" })} />
        <small>{statusEnabled ? draft.status === "active" ? "Activa" : "Pausada" : draft.status}</small>
      </td>
    </tr>
    <tr>
      <td><Tag color="blue">TN</Tag></td>
      {tn?.linked ? <>
        <td>{stockDiff ? <Tag color="orange" title="Stock distinto en Tiendanube">{tn.stock}</Tag> : tn.stock ?? "—"}</td>
        <td>{money(tn.price)}</td>
        <td><b>{money(tn.promotionalPrice ?? tn.price)}</b></td>
        <td>{tn.promotionalPrice != null && tn.price != null && tn.price > tn.promotionalPrice
          ? (100 * (1 - tn.promotionalPrice / tn.price)).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + "% OFF"
          : "Sin promoción"}</td>
        <td>—</td><td>—</td>
      </> : <td colSpan={6}>{tn ? "No vinculado" : lookup && tn === undefined ? "Consultando…" : "Sin datos de Tiendanube"}</td>}
    </tr>
  </>;
}
