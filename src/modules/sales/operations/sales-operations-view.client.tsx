"use client";

import { useMemo, useState } from "react";
import { Alert, Badge, Button, Empty, Input, Popover, Segmented, Select, Skeleton, Tag } from "antd";
import { BellOutlined, CheckCircleOutlined, ClockCircleOutlined, CloseCircleOutlined, InboxOutlined, ReloadOutlined, ShoppingCartOutlined, ArrowRightOutlined, SyncOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useSalesOperations } from "./sales-operations-provider.client";
import { syncMercadoLibreSalesAction } from "./sales-operations.actions";
import { argentinaDate, argentinaOrderDay, channelLabel, selectSalesOrders, summarizeSalesOrders, salesPeriodLabels, type SaleOrder, type SalesOperations, type SalesPeriod, type SalesChannelFilter } from "./sales-operations.model";
import { OrderCard } from "./sales-order-card.client";
import styles from "./sales-operations.module.css";
import local from "./sales-workspace.module.css";
import { SalesOrderSkeleton } from "./sales-order-skeleton";

const orderKey = (order: SaleOrder) => order.channel + ":" + order.orderId;

export function SalesNotifications() {
  const { data, error, loading, read, refresh } = useSalesOperations();
  const [open, setOpen] = useState(false);
  const notices = data?.orders.filter((order) => order.unread).slice(0, 8) ?? [];
  return (
    <Popover placement="bottomRight" trigger="click" open={open} onOpenChange={setOpen}
      content={<div className={styles.notifications}>
        <div className={styles.noticeHeader}>
          <div><strong>Notificaciones</strong><p>Ventas nuevas sin leer</p></div>
          <Button type="text" icon={<ReloadOutlined />} onClick={() => void refresh()} aria-label="Actualizar notificaciones" />
        </div>
        {error ? <Alert type="warning" showIcon title="No se pudieron actualizar los avisos." /> : null}
        {loading && !data ? <Skeleton active paragraph={{ rows: 2 }} /> :
          notices.length ? notices.map((order) => (
            <Link key={orderKey(order)} className={styles.noticeItem}
              href={"/ventas?order=" + encodeURIComponent(orderKey(order))}
              onClick={() => { void read(order); setOpen(false); }}>
              <span className={styles.noticeIcon}><ShoppingCartOutlined /></span>
              <span><strong>{order.lines[0]?.productName ?? "Nuevo pedido"}</strong>
                <small>{channelLabel(order.channel)} · #{order.orderId}</small>
                <small>{argentinaDate(order.soldAt)}</small></span>
            </Link>
          )) : <p className={styles.muted}>{error ? "No hay datos actualizados." : "Estás al día con tus notificaciones."}</p>}
        <Link className={styles.noticeFooter} href="/ventas" onClick={() => setOpen(false)}>Ver todas las ventas <ArrowRightOutlined /></Link>
      </div>}>
      <Badge count={data?.summary.unread ?? 0} overflowCount={99} offset={[-3, 4]}>
        <Button className={styles.bell} type="text" shape="circle" icon={<BellOutlined />}
          aria-label={data ? "Notificaciones de ventas: " + data.summary.unread + " sin leer" : "Notificaciones de ventas"} />
      </Badge>
    </Popover>
  );
}

function Metrics({ summary, loading, salesLabel }: Readonly<{ summary?: SalesOperations["summary"]; loading: boolean; salesLabel: string }>) {
  const metrics = [
    { label: salesLabel, value: summary?.sales, icon: <ShoppingCartOutlined />, tone: "blue" },
    { label: "Pendientes", value: summary?.pending, icon: <ClockCircleOutlined />, tone: "amber" },
    { label: "Completadas", value: summary?.completed, icon: <CheckCircleOutlined />, tone: "green" },
    { label: "Canceladas", value: summary?.cancelled, icon: <CloseCircleOutlined />, tone: "rose" },
  ];
  return <div className={styles.metrics}>
    {metrics.map((metric) => <div className={styles.metric} key={metric.label}>
      <span className={styles.metricIcon} data-tone={metric.tone}>{metric.icon}</span>
      <div><span className={styles.metricLabel}>{metric.label}</span>
        {loading && !summary ? <Skeleton.Input active size="small" style={{ width: 60 }} /> :
          <strong className={styles.metricValue}>{metric.value ?? "—"}</strong>}
      </div>
    </div>)}
  </div>;
}

export function SalesHomeSummary({ period = "today", scopedSummary, inWorkspace = false }: Readonly<{ period?: SalesPeriod; scopedSummary?: SalesOperations["summary"]; inWorkspace?: boolean }> = {}) {
  const { data, error, loading, refresh } = useSalesOperations();
  const summary = inWorkspace ? scopedSummary : data?.summary;
  const heading = period === "today" ? "Ventas de hoy" : period === "yesterday" ? "Ventas de ayer" : `Ventas · ${salesPeriodLabels[period].toLowerCase()}`;
  return <section className={styles.panel + (inWorkspace ? " " + local.panel : "")} aria-label={heading}>
    <div className={styles.heading}>
      <div>{!inWorkspace ? <span className={styles.eyebrow}>CENTRO DE VENTAS</span> : null}<h2>{heading}</h2>
        <p>Controlá los pedidos de tus dos canales en un solo lugar.</p></div>
      {inWorkspace ? <Tag>{salesPeriodLabels[period]}</Tag> : <Link className={styles.primaryLink} href="/ventas">Ver ventas <ArrowRightOutlined /></Link>}
    </div>
    <Metrics summary={summary} loading={loading} salesLabel={period === "today" ? "Ventas de hoy" : "Total de ventas"} />
    <div className={styles.channelSummary}>
      <span><i className={styles.mlDot}/> Mercado Libre <strong>{summary?.ml ?? "—"}</strong></span>
      <span><i className={styles.tnDot}/> Tienda Nube <strong>{summary?.tn ?? "—"}</strong></span>
      <small>Hora argentina · {loading ? "Cargando..." : "Actualización cada 30 s"}</small>
    </div>
    {error ? <Alert type="warning" showIcon title={error} action={<Button size="small" onClick={() => void refresh()}>Reintentar</Button>} /> : null}
  </section>;
}

type Filter = "ALL" | SaleOrder["status"];
export function SalesWorkspace({ focusOrder, initialPeriod, initialChannel }: Readonly<{ focusOrder?: string; initialPeriod?: SalesPeriod; initialChannel?: SalesChannelFilter }>) {
  const { data, error, loading, refresh, lastUpdated } = useSalesOperations();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [channel, setChannel] = useState<SalesChannelFilter>(initialChannel ?? "ALL");
  const [period, setPeriod] = useState<SalesPeriod>(initialPeriod ?? (focusOrder ? "month" : "week"));
  const [search, setSearch] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{ type: "success" | "warning" | "error"; message: string } | null>(null);
  /** Actualiza solo el listado, sin disparar la sincronización externa. */
  async function refreshList() {
    if (refreshing || syncing) return;
    setRefreshing(true);
    try { await refresh(); } finally { setRefreshing(false); }
  }
  /** Conserva la sincronización manual y el resultado de la API existente. */
  const syncMercadoLibre = async () => {
    if (syncing || refreshing) return;
    setSyncing(true);
    setSyncNotice(null);
    try {
      const result = await syncMercadoLibreSalesAction();
      if (!result.ok) {
        setSyncNotice({ type: "error", message: "No se pudo consultar la API de Mercado Libre. Revisá la conexión." });
        return;
      }
      const refreshed = await refresh();
      setSyncNotice({
        type: result.failed || !refreshed ? "warning" : "success",
        message: "Mercado Libre (48 h): " + result.found + " órdenes encontradas, " +
          result.processed + " consultas procesadas y " + result.failed + " errores." +
          (!refreshed ? " No se pudo actualizar el listado guardado." : ""),
      });
    } catch {
      setSyncNotice({ type: "error", message: "No se pudo completar la sincronización." });
    } finally {
      setSyncing(false);
    }
  };

  const scoped = useMemo(() => data ? selectSalesOrders(data.orders, data.today || argentinaOrderDay(new Date().toISOString()), period, channel, search) : [], [data, period, channel, search]);
  const summary = useMemo(() => data ? summarizeSalesOrders(scoped) : undefined, [data, scoped]);
  const results = useMemo(() => scoped.filter((order) => filter === "ALL" || order.status === filter), [scoped, filter]);

  return <main className={styles.workspace} data-dashboard-full-width="true">
    <SalesHomeSummary period={period} scopedSummary={summary} inWorkspace />
    <section className={styles.panel + " " + local.panel}>
      <div className={styles.heading}>
        <div><span className={styles.eyebrow}>GESTIÓN DE PEDIDOS</span><h2>Todas tus ventas</h2>
          <p>Marcá una venta cuando ya esté preparada. El estado de envío no cambia en las plataformas.</p></div>
      </div>
      <div className={local.actions}>
        <Button icon={<ReloadOutlined />} loading={refreshing} disabled={syncing || loading} onClick={() => void refreshList()}>Actualizar listado</Button>
        <Button type="primary" icon={<SyncOutlined />} loading={syncing} disabled={refreshing || loading}
          onClick={() => void syncMercadoLibre()}>Sincronizar Mercado Libre</Button>
      </div>
      {syncNotice ? <Alert showIcon type={syncNotice.type} title={syncNotice.message} /> : null}
      <div className={styles.filters}>
        <Segmented<Filter> className={local.statusFilters} block value={filter} onChange={setFilter} options={[
          { label: "Todas", value: "ALL" }, { label: "Pendientes", value: "PENDING" },
          { label: "Completadas", value: "COMPLETED" }, { label: "Canceladas", value: "CANCELLED" },
        ]}/>
        <div className={styles.filterControls}>
          <Select<SalesPeriod> value={period} onChange={setPeriod} options={[
            { value: "today", label: "Hoy" }, { value: "yesterday", label: "Ayer" }, { value: "week", label: "Últimos 7 días" }, { value: "month", label: "Últimos 31 días" },
          ]} aria-label="Período" />
          <Select<SalesChannelFilter> value={channel} onChange={setChannel} options={[
            { value: "ALL", label: "Todos los canales" }, { value: "MERCADOLIBRE", label: "Mercado Libre" }, { value: "TIENDANUBE", label: "Tienda Nube" },
          ]} aria-label="Canal" />
          <Input allowClear value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar pedido, producto o SKU" aria-label="Buscar ventas" />
        </div>
      </div>
    </section>
    <section className={local.listSection} aria-label="Detalles de ventas" aria-busy={loading || refreshing}>
      {lastUpdated ? <small className={local.updated}>Actualizado: {argentinaDate(lastUpdated)} hs · Hora argentina</small> : null}
      <div className={local.listHeading}><h3>Detalles de ventas</h3><small>{data ? results.length + (results.length === 1 ? " pedido" : " pedidos") : "Pedidos"}</small></div>
      <small className={local.updated}>{data ? `${scoped.length} pedidos en el período · ${data.orders.length} disponibles en ${data.days} días · ` : ""}Ordenados por fecha de venta</small>
      {loading && !data ? <SalesOrderSkeleton /> :
        !data && error ? <Alert type="error" showIcon title={error} /> :
        !results.length ? <Empty image={<InboxOutlined style={{ fontSize: 42 }} />} description={period === "today" ? "No hay pedidos registrados hoy. Seleccioná Últimos 7 días para ver las ventas anteriores." : "No hay pedidos para estos filtros."} /> :
        <div className={styles.orderList}>{results.map((order) => <OrderCard key={orderKey(order)} order={order} initialOpen={orderKey(order) === focusOrder} />)}</div>}
    </section>
  </main>;
}
