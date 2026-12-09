"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, ConfigProvider, InputNumber, Space, Table, Typography } from "antd";
import type { TableColumnsType } from "antd";
import { loadFlexPrices, saveFlexPrice } from "@/app/(dashboard)/tiktok-live/actions";
import { currency } from "./live-orders.model";
import type { FlexPrice } from "./flex-prices.model";
import styles from "./flex-prices.module.css";

const zoneClasses: Record<FlexPrice["zone"], string> = {
  CABA: styles.caba ?? "",
  "ZONA 1": styles.zone1 ?? "",
  "ZONA 2": styles.zone2 ?? "",
  "ZONA 3": styles.zone3 ?? "",
};

export function FlexPricesView() {
  const [rows, setRows] = useState<FlexPrice[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [editing, setEditing] = useState<{ position: number; amount: number | null } | null>(null);
  const editSession = useRef<{ position: number; amount: number | null } | null>(null);
  const savingRef = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadFlexPrices().then(result => {
      if (!active) return;
      if (result.ok) {
        setRows(result.data.rows);
        setCanEdit(result.data.canEdit);
      } else setError(result.message);
    }).catch(() => { if (active) setError("No se pudo cargar el tarifario."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function startEditing(row: FlexPrice) {
    if (!canEdit || savingRef.current || editSession.current) return;
    const session = { position: row.position, amount: row.amount };
    editSession.current = session;
    setEditing(session);
    setError("");
  }

  function changeAmount(amount: number | null) {
    if (!editSession.current) return;
    const session = { ...editSession.current, amount };
    editSession.current = session;
    setEditing(session);
  }

  function cancelEditing() {
    editSession.current = null;
    setEditing(null);
  }

  async function finishEditing(row: FlexPrice) {
    const session = editSession.current;
    if (!session || session.position !== row.position) return;
    cancelEditing();
    const amount = session.amount;
    if (!canEdit || savingRef.current || amount === row.amount) return;
    if (amount === null || !Number.isFinite(amount) || amount < 0 || amount > 999999999) {
      setError("Ingresá un precio válido.");
      return;
    }
    savingRef.current = true;
    setSaving(row.position);
    setError("");
    try {
      const result = await saveFlexPrice(row.position, Math.round(amount * 100) / 100, row.revision);
      if (!result.ok) { setError(result.message); return; }
      setRows(previous => previous.map(item => item.position === row.position ? result.data : item));
    } catch { setError("No se pudo guardar el precio."); }
    finally { savingRef.current = false; setSaving(null); }
  }

  const columns: TableColumnsType<FlexPrice> = [
    { title: "CORDÓN", dataIndex: "zone", key: "zone", width: "25%", align: "center", filters: ["CABA", "ZONA 1", "ZONA 2", "ZONA 3"].map(zone => ({ text: zone, value: zone })), onFilter: (value, row) => row.zone === value },
    { title: "LOCALIDAD", dataIndex: "locality", key: "locality", align: "center" },
    { title: "VALOR", key: "amount", width: "25%", align: "right", className: canEdit ? styles.priceCell : undefined, render: (_, row) => {
      if (!canEdit) return currency(row.amount);
      if (editing?.position === row.position) {
        return <InputNumber<number> autoFocus aria-label={"Valor de " + row.locality} prefix="$" min={0} max={999999999} precision={2} controls={false} style={{ width: "100%" }} value={editing.amount} onChange={changeAmount} onBlur={() => void finishEditing(row)} onPressEnter={event => event.currentTarget.blur()} onKeyDown={event => {
          if (event.key === "Escape") { event.preventDefault(); cancelEditing(); }
        }} />;
      }
      return <button type="button" className={styles.priceButton} aria-label={"Editar precio de " + row.locality} disabled={saving !== null} onClick={() => startEditing(row)}>{saving === row.position ? "Guardando…" : currency(row.amount)}</button>;
    } },
  ];

  return <Space direction="vertical" size="middle" style={{ width: "100%", maxWidth: 980 }}>
    <Typography.Title level={2}>Precio de envíos</Typography.Title>
    {error && <Alert type="error" showIcon message={error} />}
    {canEdit && <Typography.Text type="secondary">Hacé clic en un precio para editarlo. Enter o clic fuera guarda; Escape cancela.</Typography.Text>}
    {!loading && !canEdit && !error && <Typography.Text type="secondary">Solo lectura · Tu cuenta aún no tiene permiso de edición del tarifario.</Typography.Text>}
    <div className={styles.tariff}>
      <div className={styles.heading}>ENVÍOS FLEX</div>
      <ConfigProvider theme={{ components: { Table: { headerBorderRadius: 0 } } }}>
        <Table<FlexPrice> rowKey="position" columns={columns} dataSource={rows} loading={loading} rowClassName={row => zoneClasses[row.zone]} bordered size="small" pagination={false} scroll={{ x: 620 }} />
      </ConfigProvider>
      <div className={styles.footnote}>LOS VALORES NO INCLUYEN IVA</div>
      <div className={styles.footnote}>SE COBRA POR ETIQUETA / BULTO</div>
    </div>
  </Space>;
}
