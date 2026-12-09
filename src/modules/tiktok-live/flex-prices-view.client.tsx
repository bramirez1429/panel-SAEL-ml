"use client";

import { useEffect, useState } from "react";
import { Alert, Button, InputNumber, Space, Table, Typography } from "antd";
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
  const [drafts, setDrafts] = useState<Record<number, number>>({});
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

  async function save(row: FlexPrice) {
    const amount = drafts[row.position];
    if (!canEdit || amount === undefined || saving !== null) return;
    setSaving(row.position);
    setError("");
    try {
      const result = await saveFlexPrice(row.position, amount, row.revision);
      if (!result.ok) { setError(result.message); return; }
      setRows(previous => previous.map(item => item.position === row.position ? result.data : item));
      setDrafts(previous => {
        const next = { ...previous };
        delete next[row.position];
        return next;
      });
    } catch { setError("No se pudo guardar el precio."); }
    finally { setSaving(null); }
  }

  const columns: TableColumnsType<FlexPrice> = [
    { title: "CORDÓN", dataIndex: "zone", key: "zone", width: "25%", align: "center", filters: ["CABA", "ZONA 1", "ZONA 2", "ZONA 3"].map(zone => ({ text: zone, value: zone })), onFilter: (value, row) => row.zone === value },
    { title: "LOCALIDAD", dataIndex: "locality", key: "locality", align: "center" },
    { title: "VALOR", key: "amount", width: canEdit ? 250 : "25%", align: "right", render: (_, row) => canEdit ? (
      <Space>
        <InputNumber aria-label={"Valor de " + row.locality} prefix="$" min={0} max={999999999} precision={2} style={{ width: 135 }} value={drafts[row.position] ?? row.amount} disabled={saving !== null} onChange={value => {
          if (value !== null) setDrafts(previous => ({ ...previous, [row.position]: value }));
        }} />
        <Button size="small" disabled={saving !== null || drafts[row.position] === undefined || drafts[row.position] === row.amount} loading={saving === row.position} onClick={() => void save(row)}>Guardar</Button>
      </Space>
    ) : currency(row.amount) },
  ];

  return <Space direction="vertical" size="middle" style={{ width: "100%", maxWidth: 980 }}>
    <Typography.Title level={2}>Precio de envíos</Typography.Title>
    {error && <Alert type="error" showIcon message={error} />}
    {!loading && !canEdit && !error && <Typography.Text type="secondary">Solo lectura</Typography.Text>}
    <div className={styles.tariff}>
      <div className={styles.heading}>ENVÍOS FLEX</div>
      <Table<FlexPrice> rowKey="position" columns={columns} dataSource={rows} loading={loading} rowClassName={row => zoneClasses[row.zone]} bordered size="small" pagination={false} scroll={{ x: 620 }} />
      <div className={styles.footnote}>LOS VALORES NO INCLUYEN IVA</div>
      <div className={styles.footnote}>SE COBRA POR ETIQUETA / BULTO</div>
    </div>
  </Space>;
}
