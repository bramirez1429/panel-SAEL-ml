"use client";

import { Alert, Button, Image, Input, InputNumber, Modal, Checkbox, Col, Row, Switch, Select, Space, Spin, Typography, message } from "antd";
import { loadReplicationPreviewAction } from "@/app/(dashboard)/replicar/actions";
import { useEffect, useRef, useState } from "react";

import type { ReplicationOptions, TiendanubeCategory, TiendanubeReplicationAction } from "../domain/tiendanube-replication.model";
import type { ReplicationPreview } from "@/modules/replication/domain/replication.model";

export type ReplicatePublicationAction = (
  sourceKey: string,
  options: ReplicationOptions,
) => Promise<Readonly<{ ok: true; action: TiendanubeReplicationAction } | { ok: false; message: string }>>;

export type ReplicationModalLoadState = "LOADING" | "LOAD_ERROR" | "READY";
type ReplicationPhase = "CONFIGURING" | "PROCESSING" | "SUCCESS" | "REPLICATION_ERROR";

type Props = Readonly<{
  open: boolean;
  sourceKey: string;
  action: ReplicatePublicationAction;
  categories: readonly TiendanubeCategory[];
  preview?: ReplicationPreview | null;
  loadState?: ReplicationModalLoadState;
  loadError?: string | null;
  onLoadRetry?: () => void;
  onGoToIntegrations?: () => void;
  onClose: () => void;
  onResult?: (result: Readonly<{ ok: true; action: TiendanubeReplicationAction } | { ok: false; message: string }>) => void;
}>;

const defaultSettings = { copyImages: true, copySku: true, copyDescription: true, copyStock: true, publish: false };

const INTEGRATION_ERROR = "integración con tiendanube no está configurada correctamente";

export function TiendanubeReplicationModal({
  open,
  sourceKey,
  action,
  categories,
  preview: suppliedPreview,
  loadState = "READY",
  loadError = null,
  onLoadRetry,
  onGoToIntegrations,
  onClose,
  onResult,
}: Props) {
  const [loaded, setLoaded] = useState<ReplicationPreview | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const preview = suppliedPreview ?? (loaded?.sourceKey === sourceKey ? loaded : null);
  useEffect(() => {
    if (!open || suppliedPreview !== undefined) return;
    let active = true;
    setPreviewError(false);
    setLoaded(null);
    void loadReplicationPreviewAction(sourceKey).then(result => {
      if (!active) return;
      if (result.ok) setLoaded(result.preview);
      else setPreviewError(true);
    }).catch(() => { if (active) setPreviewError(true); });
    return () => { active = false; };
  }, [open, sourceKey, suppliedPreview]);
  const activeRef = useRef(false);
  const lastOptionsRef = useRef<ReplicationOptions | null>(null);
  const [phase, setPhase] = useState<ReplicationPhase>("CONFIGURING");
  const [title, setTitle] = useState(preview?.title ?? "");
  const [price, setPrice] = useState<number>();
  const [promotionalPrice, setPromotionalPrice] = useState<number>();
  const [tags, setTags] = useState<string[]>([]);
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [settings, setSettings] = useState(defaultSettings);
  const categoryId = categoryIds[0];
  const sourcePrice = preview && preview.priceFrom === preview.priceTo ? preview.priceFrom ?? undefined : undefined;
  const priceMode = price === undefined || price === sourcePrice ? "KEEP_SOURCE" : "OVERRIDE";
  const tagMode = tags.length && (!preview || tags.join(",") !== preview.tags.join(",")) ? "OVERRIDE" : "KEEP_SOURCE";
  const featured = categories.find(c => c.name.trim().toLowerCase() === "destacados");
  const [failure, setFailure] = useState<string | null>(null);
  const [completedAction, setCompletedAction] = useState<TiendanubeReplicationAction | null>(null);
  const [messageApi, contextHolder] = message.useMessage();
  const running = phase === "PROCESSING";

  useEffect(() => {
    if (!open) return;
    setPhase("CONFIGURING");
    setFailure(null);
    setCompletedAction(null);
    setTitle(preview?.title ?? "");
    setPrice(sourcePrice);
    setPromotionalPrice(undefined);
    setTags([...(preview?.tags ?? [])]);
    setCategoryIds([]);
    setSeoTitle("");
    setSeoDescription("");
    setSettings(defaultSettings);
    lastOptionsRef.current = null;
  }, [open, preview, sourcePrice, sourceKey]);

  function configuredOptions(): ReplicationOptions | null {
    const normalizedTitle = title.trim();
    if (preview && !normalizedTitle) {
      messageApi.error("El título no puede quedar vacío.");
      return null;
    }
    if (categoryIds.length > 30) { messageApi.error("Seleccioná hasta 30 categorías."); return null; }
    if (categoryId === undefined || categoryIds.some(id => !categories.some(c => c.id === id))) {
      messageApi.error("Seleccioná una categoría.");
      return null;
    }
    if (priceMode === "OVERRIDE" && (price === undefined || !Number.isFinite(price) || price <= 0)) {
      messageApi.error("El precio debe ser mayor que cero.");
      return null;
    }
    if (promotionalPrice !== undefined && (!Number.isFinite(promotionalPrice) || promotionalPrice <= 0)) {
      messageApi.error("El precio promocional debe ser mayor que cero.");
      return null;
    }

    const effectivePrice = price ?? preview?.priceFrom ?? undefined;
    if (promotionalPrice !== undefined && effectivePrice !== undefined && promotionalPrice >= effectivePrice) {
      messageApi.error("El precio promocional debe ser menor que el precio normal.");
      return null;
    }

    const normalizedTags = normalizeTags(tags);
    if (tagMode === "OVERRIDE" && normalizedTags.length === 0) {
      messageApi.error("Agregá al menos un tag.");
      return null;
    }

    return {
      ...(normalizedTitle ? { title: normalizedTitle } : {}),
      priceMode,
      tagMode,
      categoryId, categoryIds, ...settings,
      ...(seoTitle.trim() ? { seoTitle: seoTitle.trim() } : {}),
      ...(seoDescription.trim() ? { seoDescription: seoDescription.trim() } : {}),
      ...(priceMode === "OVERRIDE" && price !== undefined ? { price } : {}),
      ...(promotionalPrice !== undefined ? { promotionalPrice } : {}),
      ...(tagMode === "OVERRIDE" ? { tags: normalizedTags } : {}),
    };
  }

  async function executeReplication(options: ReplicationOptions): Promise<void> {
    if (activeRef.current) return;
    activeRef.current = true;
    lastOptionsRef.current = options;
    setFailure(null);
    setPhase("PROCESSING");

    try {
      const result = await action(sourceKey, options);
      onResult?.(result);
      if (!result.ok) {
        setFailure(result.message);
        setPhase("REPLICATION_ERROR");
        return;
      }
      setCompletedAction(result.action);
      setPhase("SUCCESS");
    } catch {
      const result = { ok: false as const, message: "No se pudo replicar la publicación en Tiendanube." };
      onResult?.(result);
      setFailure(result.message);
      setPhase("REPLICATION_ERROR");
    } finally {
      activeRef.current = false;
    }
  }

  function startReplication(): void {
    const options = configuredOptions();
    if (options) void executeReplication(options);
  }

  function retryReplication(): void {
    const options = lastOptionsRef.current;
    if (options) void executeReplication(options);
  }

  const isIntegrationError = loadError?.toLocaleLowerCase().includes(INTEGRATION_ERROR) ?? false;
  const waiting = suppliedPreview === undefined && !preview && !previewError;
  const modalLoadState = loadState === "READY" ? (waiting ? "LOADING" : null) : loadState;
  const close = running ? undefined : onClose;

  return <>
    {contextHolder}
    <Modal
      width={760} centered styles={{ body: { maxHeight: "72dvh", overflowY: "auto", paddingRight: 6 } }}
      open={open}
      title="Replicar en Tiendanube"
      closable={!running}
      keyboard={!running}
      mask={{ closable: !running }}
      onCancel={close}
      footer={modalFooter({
        loadState: modalLoadState,
        phase,
        close: onClose,
        start: startReplication,
        retry: modalLoadState === "LOAD_ERROR" ? onLoadRetry : retryReplication,
        back: () => { setFailure(null); setPhase("CONFIGURING"); },
        integrationError: isIntegrationError,
        goToIntegrations: onGoToIntegrations,
      })}
    >
      {modalLoadState === "LOADING" ? <Space direction="vertical" style={{ width: "100%" }}><Spin size="large" /><Typography.Text>Cargando información de replicación...</Typography.Text></Space> : null}
      {modalLoadState === "LOAD_ERROR" ? <Alert type={isIntegrationError ? "warning" : "error"} showIcon message={loadError} /> : null}
      {modalLoadState === null && phase === "CONFIGURING" ? <Space direction="vertical" size={16} style={{ width: "100%" }}>
        {previewError && <Alert type="warning" message="Sin vista previa. Los campos vacíos conservan los datos de Mercado Libre." />}
        {preview && <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {preview.thumbnailUrl && <Image preview={false} src={preview.thumbnailUrl} width={72} height={78} style={{ objectFit: "contain" }} alt="" />}
          <div style={{ flex: 1 }}>
            <Typography.Text strong>Título del producto</Typography.Text>
            <Input aria-label="Título" value={title} onChange={event => setTitle(event.target.value)} />
          </div>
        </div>}
        {preview?.variants?.length ? <details>
          <summary style={{ color: "#1668dc", cursor: "pointer" }}>Ver variantes de Mercado Libre ({preview.variants.length})</summary>
          <div style={{ overflowX: "auto", maxHeight: 200 }}>
            <table style={{ width: "100%", textAlign: "left" }}>
              <thead><tr><th>Variante</th><th>SKU</th><th>Stock</th><th>Precio</th></tr></thead>
              <tbody>{preview.variants.map((v, i) => <tr key={i}><td>{v.label}</td><td>{v.sku || "—"}</td><td>{v.stock}</td><td>$ {v.price.toLocaleString("es-AR")}</td></tr>)}</tbody>
            </table>
          </div>
        </details> : null}
        <div>
          <Typography.Text strong>Categorías de Tiendanube <span style={{ color: "#cf1322" }}>*</span></Typography.Text>
          <Select<number[]> mode="multiple" showSearch optionFilterProp="label" aria-label="Categorías de Tiendanube" aria-required
            placeholder="Buscá y seleccioná una o más categorías" style={{ width: "100%", marginTop: 4 }}
            value={categoryIds} onChange={setCategoryIds} maxCount={30}
            options={categories.map(c => ({ label: c.name, value: c.id }))} />
          {!categories.length && <Alert type="warning" message="No hay categorías disponibles. Revisá la conexión y las categorías de Tiendanube." />}
        </div>
        <Row gutter={[12, 10]}>
          <Col xs={24} sm={8}>Precio Mercado Libre
            <Input disabled value={sourcePrice != null ? "$ " + sourcePrice.toLocaleString("es-AR") : preview?.priceFrom != null ? "$ " + preview.priceFrom + " – " + preview.priceTo : "Según publicación"} />
          </Col>
          <Col xs={24} sm={8}>Precio Tiendanube
            <InputNumber<number> aria-label="Precio normal" prefix="$" placeholder="Por variante" value={price ?? null} onChange={v => setPrice(v ?? undefined)} style={{ width: "100%" }} />
          </Col>
          <Col xs={24} sm={8}>Precio promocional
            <InputNumber<number> aria-label="Precio promocional TN" prefix="$" placeholder="Opcional" value={promotionalPrice ?? null} onChange={v => setPromotionalPrice(v ?? undefined)} style={{ width: "100%" }} />
          </Col>
        </Row>
        {sourcePrice === undefined && <Typography.Text type="secondary">Dejá el precio vacío para mantener los precios de cada variante.</Typography.Text>}
        <div>
          <Typography.Text strong>Opciones de réplica</Typography.Text>
          <Row gutter={[10, 8]} style={{ marginTop: 8 }}>
            {([["copyImages", "Copiar imágenes"], ["copySku", "Mantener SKU por variante"], ["copyDescription", "Copiar descripción"], ["copyStock", "Copiar stock disponible"]] as const).map(([key, label]) =>
              <Col xs={24} sm={12} key={key}><Checkbox checked={settings[key]} onChange={e => setSettings({ ...settings, [key]: e.target.checked })}>{label}</Checkbox></Col>)}
          </Row>
          {!settings.copyStock && <Typography.Text type="secondary">Los productos nuevos se crean con stock cero.</Typography.Text>}
          {featured && <div style={{ marginTop: 10 }}><Checkbox checked={categoryIds.includes(featured.id)}
            onChange={e => setCategoryIds(e.target.checked ? [...categoryIds, featured.id] : categoryIds.filter(id => id !== featured.id))}>
            Agregar a la categoría Destacados</Checkbox></div>}
        </div>
        <details>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>SEO y búsqueda en la tienda</summary>
          <Row gutter={[12, 10]} style={{ marginTop: 10 }}>
            <Col xs={24} sm={16}>Etiquetas
              <Select<string[]> mode="tags" aria-label="Etiquetas" tokenSeparators={[","]} placeholder="Mantener las de Mercado Libre" value={tags} onChange={setTags} style={{ width: "100%" }} />
            </Col>
            <Col xs={24} sm={8}>Marca<Input aria-label="Marca" disabled value="SAEL" /></Col>
            <Col span={24}>Título SEO (opcional)
              <Input aria-label="Título SEO" maxLength={70} showCount value={seoTitle} onChange={e => setSeoTitle(e.target.value)} />
            </Col>
            <Col span={24} style={{ paddingBottom: 22 }}>Descripción SEO (opcional)
              <Input.TextArea aria-label="Descripción SEO" rows={2} maxLength={160} showCount value={seoDescription} onChange={e => setSeoDescription(e.target.value)} />
            </Col>
          </Row>
        </details>
        <Space><Switch aria-label="Publicar al replicar" checked={settings.publish} onChange={publish => setSettings({ ...settings, publish })} />Publicar al replicar</Space>
        {!settings.publish && <Typography.Text type="secondary">El producto quedará oculto, incluso si ya existe en Tiendanube.</Typography.Text>}
      </Space> : null}
      {modalLoadState === null && phase === "PROCESSING" ? <Space direction="vertical" align="center" style={{ width: "100%" }}><Spin size="large" /><Typography.Text>Replicando publicación...</Typography.Text></Space> : null}
      {modalLoadState === null && phase === "SUCCESS" ? <Alert type="success" showIcon message="Replicado correctamente en Tiendanube." description={completedAction === "created" ? "Producto creado correctamente en Tiendanube." : "Producto actualizado correctamente en Tiendanube."} /> : null}
      {modalLoadState === null && phase === "REPLICATION_ERROR" ? <Alert type="error" showIcon message={failure} /> : null}
    </Modal>
  </>;
}

function modalFooter({ loadState, phase, close, start, retry, back, integrationError, goToIntegrations }: Readonly<{
  loadState: ReplicationModalLoadState | null;
  phase: ReplicationPhase;
  close: () => void;
  start: () => void;
  retry?: () => void;
  back: () => void;
  integrationError: boolean;
  goToIntegrations?: () => void;
}>) {
  if (loadState === "LOADING" || phase === "PROCESSING") return null;
  if (loadState === "LOAD_ERROR") {
    if (integrationError) return <Space><Button onClick={close}>Cerrar</Button><Button type="primary" onClick={goToIntegrations}>Ir a Integraciones</Button></Space>;
    return <Space><Button onClick={close}>Cerrar</Button><Button type="primary" onClick={retry}>Reintentar</Button></Space>;
  }
  if (phase === "SUCCESS") return <Button type="primary" onClick={close}>Listo</Button>;
  if (phase === "REPLICATION_ERROR") return <Space><Button onClick={back}>Volver</Button><Button type="primary" onClick={retry}>Reintentar</Button></Space>;
  return <Space><Button onClick={close}>Cancelar</Button><Button type="primary" onClick={start}>Replicar en Tiendanube</Button></Space>;
}

function normalizeTags(values: readonly string[]): string[] {
  const seen = new Set<string>();
  return values.flatMap((value) => {
    const trimmed = value.trim();
    const key = trimmed.toLocaleLowerCase("es");
    if (!key || seen.has(key)) return [];
    seen.add(key);
    return [trimmed];
  });
}
