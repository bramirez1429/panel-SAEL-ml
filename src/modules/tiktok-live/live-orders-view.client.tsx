"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Card, Input, InputNumber, Select, Space, Statistic, Table, Tabs, Tag, Typography } from "antd";
import type { TableColumnsType } from "antd";
import { PrinterOutlined, PlusOutlined, SaveOutlined } from "@ant-design/icons";
import { loadLiveOrders, saveLiveOrder } from "@/app/(dashboard)/tiktok-live/actions";
import { carrierFor, carriers, currency, emptyOrder, groupLiveOrders, labelProblem, modalityOptions, numberLabel, shippingPatch, total, type LiveOrder, type OrderInput, type ShippingMethod } from "./live-orders.model";
import { downloadLabel } from "./live-label.client";

type Row = OrderInput & { key: string; saved?: LiveOrder; dirty: boolean };
const asRow = (order: LiveOrder): Row => ({ ...order, key: String(order.id), saved: order, dirty: false });
const purchaseOptions = [
  { value: "PRENDA", label: "Prenda" }, { value: "PACK", label: "Pack" }, { value: "MIXTO", label: "Mixto" },
];
const paymentOptions = [
  { value: "PENDING", label: "Pendiente" }, { value: "PAID", label: "Pagado" }, { value: "CANCELLED", label: "Cancelado" },
];

const shippingStatusOptions = [
  { value: "PENDING", label: "Pendiente" },
  { value: "CANCELLED", label: "Cancelado" },
  { value: "DELIVERED", label: "Entregado" },
] satisfies { value: OrderInput["shipping_status"]; label: string }[];
const shippingStatusColors: Record<OrderInput["shipping_status"], string> = {
  PENDING: "gold", CANCELLED: "red", DELIVERED: "green",
};

export function LiveOrdersView() {
  const [rows, setRows] = useState<Row[]>([]);
  const [activeTab, setActiveTab] = useState("orders");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void loadLiveOrders().then(result => {
      if (!active) return;
      if (result.ok) setRows(result.data.map(asRow));
      else setError(result.message);
    }).catch(() => { if (active) setError("No se pudieron cargar los pedidos."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function edit(key: string, patch: Partial<OrderInput>) {
    setRows(previous => previous.map(row => row.key === key ? { ...row, ...patch, dirty: true } : row));
  }
  function add() {
    setRows(previous => [...previous, { ...emptyOrder, key: crypto.randomUUID(), dirty: true }]);
  }
  async function save(row: Row): Promise<LiveOrder | null> {
    if (!row.customer_name.trim()) { setError("Ingresá el nombre de la clienta."); return null; }
    if (["PENDING", "PICKUP"].includes(row.shipping_method) && row.shipping_amount !== 0) {
      setError("Seleccioná un transporte con envío antes de guardar ese importe.");
      return null;
    }
    setSaving(row.key); setError("");
    try {
      const result = await saveLiveOrder(row, row.saved?.id, row.saved?.revision);
      if (result.ok) {
        setRows(previous => previous.map(item => item.key === row.key ? asRow(result.data) : item));
        return result.data;
      }
      setError(result.message);
    } catch { setError("No se pudo guardar el pedido."); }
    finally { setSaving(null); }
    return null;
  }
  async function download(row: Row) {
    setError("");
    const problem = labelProblem(row);
    if (problem) { setError(problem); return; }
    const order = row.dirty || !row.saved ? await save(row) : row.saved;
    if (!order) return;
    try { downloadLabel(order); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo generar la etiqueta."); }
  }
  function textColumn(title: string, field: "customer_name" | "phone" | "customer_document" | "customer_email" | "detail" | "address" | "neighborhood" | "reference" | "locality" | "province" | "postal_code", width: number, maxLength: number): TableColumnsType<Row>[number] {
    return { title, key: field, width, render: (_, row) => <Input aria-label={title} value={row[field]} maxLength={maxLength} disabled={saving === row.key} onChange={event => edit(row.key, { [field]: event.target.value })} /> };
  }
  function moneyColumn(title: string, field: "subtotal" | "shipping_amount"): TableColumnsType<Row>[number] {
    return { title, key: field, width: 135, render: (_, row) => <InputNumber aria-label={title} style={{ width: "100%" }} min={0} max={999999999} precision={2} prefix="$" value={row[field]} disabled={saving === row.key} onChange={value => edit(row.key, { [field]: value ?? 0 })} /> };
  }
  const columns: TableColumnsType<Row> = [
    { title: "N.º", key: "number", width: 95, fixed: "start", render: (_, row) => row.saved ? numberLabel(row.saved.id) : <Tag>Nuevo</Tag> },
    { title: "Envío", key: "shipping-status", width: 155, fixed: "start", render: (_, row) =>
      <Select<OrderInput["shipping_status"]> aria-label="Estado de envío" style={{ width: "100%" }} value={row.shipping_status} options={shippingStatusOptions} disabled={saving !== null} labelRender={({ value, label }) => <Tag color={shippingStatusColors[value as OrderInput["shipping_status"]]}>{label}</Tag>} onChange={value => {
        const next = { ...row, shipping_status: value, dirty: true };
        edit(row.key, { shipping_status: value });
        if (row.saved) void save(next);
      }} />
    },
    textColumn("Clienta", "customer_name", 180, 150),
    textColumn("WhatsApp", "phone", 165, 40),
    textColumn("DNI (opcional)", "customer_document", 150, 40),
    textColumn("Email (opcional)", "customer_email", 230, 254),
    { title: "Tipo de compra", key: "purchase", width: 145, render: (_, row) => <Select aria-label="Tipo de compra" style={{ width: "100%" }} value={row.purchase_type} options={purchaseOptions} disabled={saving === row.key} onChange={value => edit(row.key, { purchase_type: value })} /> },
    { title: "Detalle del pack o prenda", key: "detail", width: 270, render: (_, row) => <Input.TextArea aria-label="Detalle del pack o prenda" autoSize={{ minRows: 1, maxRows: 4 }} maxLength={2000} value={row.detail} disabled={saving === row.key} onChange={event => edit(row.key, { detail: event.target.value })} /> },
    moneyColumn("Subtotal", "subtotal"),
    { title: "Correo / transporte", key: "carrier", width: 195, render: (_, row) => <Select aria-label="Correo / transporte" style={{ width: "100%" }} value={carrierFor(row.shipping_method).value} options={carriers.map(({ value, label }) => ({ value, label }))} disabled={saving === row.key} onChange={value => {
      const carrier = carriers.find(item => item.value === value);
      if (carrier) edit(row.key, shippingPatch(carrier.methods[0]));
    }} /> },
    { title: "Modalidad de envío", key: "shipping", width: 170, render: (_, row) => <Select<ShippingMethod> aria-label="Modalidad de envío" style={{ width: "100%" }} value={row.shipping_method} options={modalityOptions(row.shipping_method)} disabled={saving === row.key} onChange={value => edit(row.key, shippingPatch(value))} /> },
    moneyColumn("Monto envío", "shipping_amount"),
    textColumn("Dirección / sucursal", "address", 240, 300),
    textColumn("Barrio", "neighborhood", 160, 120),
    textColumn("Referencia", "reference", 250, 300),
    textColumn("Localidad", "locality", 155, 120),
    textColumn("Provincia", "province", 155, 120),
    textColumn("Código postal", "postal_code", 120, 20),
    { title: "Pago total", key: "total", width: 150, render: (_, row) => <Typography.Text strong>{currency(total(row))}</Typography.Text> },
    { title: "Estado del pago", key: "payment", width: 150, render: (_, row) => <Select aria-label="Estado del pago" style={{ width: "100%" }} value={row.payment_status} options={paymentOptions} disabled={saving === row.key} onChange={value => edit(row.key, { payment_status: value })} /> },
    { title: "Acciones", key: "actions", width: 205, fixed: "end", render: (_, row) => <Space direction="vertical" size={4}>
      <Button size="small" type={row.dirty ? "primary" : "default"} icon={<SaveOutlined />} disabled={!row.dirty || saving !== null || !row.customer_name.trim()} loading={saving === row.key} onClick={() => void save(row)}>Guardar</Button>
      <Button size="small" icon={<PrinterOutlined />} disabled={saving !== null} onClick={() => void download(row)}>Imprimir etiqueta</Button>
      {!row.saved && <Button size="small" type="text" danger disabled={saving === row.key} onClick={() => setRows(previous => previous.filter(item => item.key !== row.key))}>Quitar borrador</Button>}
    </Space> },
  ];
  const grouped = groupLiveOrders(rows);
  const confirmed = rows.flatMap(row => row.saved ? [row.saved] : []);
  const paid = confirmed.filter(order => order.payment_status === "PAID");
  const pending = confirmed.filter(order => order.payment_status === "PENDING");
  return <Space direction="vertical" size="large" style={{ width: "100%", minWidth: 0, maxWidth: "100%" }}>
    <div><Typography.Title level={2}>TikTok Live</Typography.Title><Typography.Text type="secondary">Pedidos directos de SAEL · Etiquetas térmicas 100 × 150 mm</Typography.Text></div>
    <Space wrap>
      <Card size="small"><Statistic title="Pedidos guardados" value={confirmed.length} /></Card>
      <Card size="small"><Statistic title="Cobrado" value={currency(paid.reduce((sum, row) => sum + total(row), 0))} /></Card>
      <Card size="small"><Statistic title="Pendiente" value={currency(pending.reduce((sum, row) => sum + total(row), 0))} /></Card>
    </Space>
    {error && <Alert type="error" showIcon message={error} closable onClose={() => setError("")} />}
    <Typography.Text type="secondary">Seleccioná el correo y la modalidad: el monto se completa automáticamente y podés editarlo. Imprimir etiqueta guarda el pedido si hace falta y descarga el PDF listo para impresión. La etiqueta propia no reemplaza la guía oficial del correo.</Typography.Text>
    <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
      { key: "orders", label: "Pedidos (" + grouped.active.length + ")" },
      { key: "delivered", label: "Envíos entregados (" + grouped.delivered.length + ")" },
    ]} />
    <Table<Row> rowKey="key" columns={columns} dataSource={activeTab === "delivered" ? grouped.delivered : grouped.active} loading={loading} scroll={{ x: 3425 }} pagination={false} size="small" bordered footer={activeTab === "orders" ? () => <Button type="dashed" block icon={<PlusOutlined />} disabled={loading || saving !== null} onClick={add}>Agregar pedido</Button> : undefined} />
  </Space>;
}
