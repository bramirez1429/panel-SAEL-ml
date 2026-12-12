"use client";

import { useState } from "react";
import { Alert, Badge, Button, Popover, Skeleton } from "antd";
import { ArrowRightOutlined, BellOutlined, InboxOutlined, ReloadOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useTodaySales } from "./today-sales-provider.client";
import styles from "./sales-operations.module.css";
import local from "./today-sales.module.css";

/** Muestra la hora argentina en formato de 24 horas. */
function formatTime(value: string) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));
}

/** Resumen de pedidos pagados y unidades, obtenido directamente de Mercado Libre. */
export function TodaySalesSummary() {
  const { data, loading, error, refresh } = useTodaySales();
  const count = data?.orders.length;
  const units = data?.orders.reduce((total, order) => total + order.quantity, 0);
  return <section className={styles.panel} aria-label="Ventas de hoy">
    <div className={styles.heading}>
      <div><h2>Ventas de hoy</h2><p>Mercado Libre · Hora argentina</p></div>
      <Link className={styles.primaryLink} href="/ventas?period=today&channel=MERCADOLIBRE">Ver ventas <ArrowRightOutlined /></Link>
    </div>
    <div className={local.metrics}>
      {[{ label: "Ventas", value: count, icon: <ShoppingCartOutlined /> }, { label: "Unidades", value: units, icon: <InboxOutlined /> }].map(metric =>
        <div className={styles.metric} key={metric.label}>
          <span className={styles.metricIcon}>{metric.icon}</span>
          <div><span className={styles.metricLabel}>{metric.label}</span>
            {loading && !data ? <Skeleton.Input active size="small" style={{ width: 48 }} /> : <strong className={styles.metricValue}>{metric.value ?? "—"}</strong>}
          </div>
        </div>)}
    </div>
    <small className={styles.muted}>{data ? "Actualizado " + formatTime(data.fetchedAt) + " hs" : "Consultando Mercado Libre"}{data && error ? " · Datos sin actualizar" : ""}</small>
    {error ? <Alert type="warning" showIcon title={error} action={<Button size="small" onClick={() => void refresh()}>Reintentar</Button>} /> : null}
  </section>;
}

/** La campana solo muestra ventas de hoy y marca las visibles como leídas al abrir. */
export function TodaySalesNotifications() {
  const { data, loading, error, refresh, markRead } = useTodaySales();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [readError, setReadError] = useState(false);
  const orders = data?.orders ?? [];
  const unread = orders.filter(order => order.unread);

  async function seeNotices() {
    if (saving || !unread.length) return;
    setSaving(true); setReadError(false);
    const ok = await markRead(unread.map(order => order.orderId));
    setReadError(!ok); setSaving(false);
  }

  return <Popover placement="bottomRight" trigger="click" open={open} onOpenChange={value => { setOpen(value); if (value) void seeNotices(); }}
    content={<div className={styles.notifications}>
      <div className={styles.noticeHeader}>
        <div><strong>Ventas de hoy</strong><p>Mercado Libre · {orders.length} pedidos</p></div>
        <Button type="text" icon={<ReloadOutlined />} onClick={() => void refresh()} aria-label="Actualizar ventas" />
      </div>
      {error ? <Alert type="warning" title={error} /> : null}
      {readError ? <Alert type="warning" title="No se pudieron marcar como vistas." action={<Button size="small" onClick={() => void seeNotices()}>Reintentar</Button>} /> : null}
      {saving ? <small className={styles.muted}>Marcando como vistas…</small> : null}
      <div className={local.noticeList}>
        {loading && !data ? <Skeleton active paragraph={{ rows: 2 }} /> : orders.length ? orders.map(order =>
          <Link key={order.orderId} href={"/ventas?order=" + encodeURIComponent("MERCADOLIBRE:" + order.orderId)} className={styles.noticeItem} onClick={() => { setOpen(false); if (order.unread) void markRead([order.orderId]); }}>
            <span className={styles.noticeIcon}><ShoppingCartOutlined /></span>
            <span><strong>{order.title}</strong><small>#{order.orderId} · {order.quantity} unidad(es)</small><small>{formatTime(order.soldAt)} hs{order.unread ? " · Nueva" : ""}</small></span>
          </Link>) : <p className={styles.muted}>{error ? "No hay datos actualizados." : "No hay ventas de hoy."}</p>}
      </div>
      {unread.length && !saving ? <Button size="small" onClick={() => void seeNotices()}>Marcar como vistas</Button> : null}
      <Link className={styles.noticeFooter} href="/ventas?period=today&channel=MERCADOLIBRE" onClick={() => setOpen(false)}>Ver ventas de hoy <ArrowRightOutlined /></Link>
    </div>}>
    <Badge count={unread.length} overflowCount={99} offset={[-3, 4]}><Button className={styles.bell + " " + local.bell} type="text" shape="circle" icon={<BellOutlined />} aria-label={"Ventas de hoy: " + unread.length + " sin leer"} /></Badge>
  </Popover>;
}
