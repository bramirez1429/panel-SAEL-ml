"use client";

import { Alert, Button, Modal, Space, Typography, message } from "antd";
import { useEffect, useRef, useState } from "react";

import { publicationTitlePresentation } from "@/shared/lib/publication-size";
import { PublicationSizeTag } from "@/shared/ui/publication-size-tag";

import type { PromotionRow } from "../domain/promotion.model";
import type { PromotionOption } from "../domain/promotions.repository";
import { quotePromotionPrice } from "./promotion-options.action";
import { applySelectionWithRetry } from "./apply-selection-with-retry.client";
import { PromotionCurrencyInput } from "./promotion-bulk-price-editor.client";
import {
  initialPromotionPrices,
  canEditPromotionPrice,
  money,
  percentage,
  promotionDiscountPercent,
  validSelectionPrice,
} from "./promotion-bulk-price.helpers";
import {
  promotionSelection,
  usePromotionGlobalStore,
} from "./promotion-global.store";
import { PromotionCampaignTag } from "./promotions-table-cells";

type Props = Readonly<{
  publication: PromotionRow;
  option: PromotionOption;
  onClose: () => void;
  onCompleted?: () => void | Promise<void>;
}>;

export function PromotionIndividualApplicationModal({
  publication,
  option,
  onClose,
  onCompleted,
}: Props) {
  const [messageApi, contextHolder] = message.useMessage();
  const activeRef = useRef(false);
  const selection = promotionSelection(publication, option);
  const initialPrice = initialPromotionPrices([selection])[selection.key] ?? null;
  const [draftPrice, setDraftPrice] = useState<number | null>(initialPrice);
  const [selectedPrice, setSelectedPrice] = useState<number | null>(initialPrice);
  const [priceApplied, setPriceApplied] = useState(false);
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const invalidateOptions = usePromotionGlobalStore((state) => state.invalidateOptions);
  const editable = canEditPromotionPrice(option);
  const originalPrice = option.originalPrice ?? publication.price;
  const individual = option.type === "PRICE_DISCOUNT" && option.status === "candidate";
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
  const earliest = option.startDate?.slice(0, 10) || today;
  const latest = option.finishDate?.slice(0, 10) || "";
  const minStart = earliest > today ? earliest : today;
  const [start, setStart] = useState(minStart);
  const [finish, setFinish] = useState(latest);
  const validDates = Boolean(start && finish && start >= minStart && finish >= start &&
    (!latest || finish <= latest) && Date.parse(finish) - Date.parse(start) < 14 * 86400000);
  const hasUnappliedDraft = editable && draftPrice !== selectedPrice;
  const canApplyDraft = editable && validSelectionPrice(selection, draftPrice) &&
    (!individual || (draftPrice !== null && originalPrice !== null && draftPrice < originalPrice));
  const canParticipate = (
    editable ? validSelectionPrice(selection, selectedPrice) : option.canApply
  ) && !hasUnappliedDraft && (!individual || (canApplyDraft && validDates && priceApplied));
  const displayedPromotionPrice = priceApplied
    ? selectedPrice
    : option.promotionPrice;
  const titlePresentation = publicationTitlePresentation(publication.title);

  function applyDraftPrice(): void {
    if (!canApplyDraft) return;
    setSelectedPrice(draftPrice);
    setPriceApplied(true);
    setFailure(null);
  }

  async function participate(): Promise<void> {
    if (activeRef.current || !canParticipate) return;

    activeRef.current = true;
    setRunning(true);
    setFailure(null);

    try {
      const result = await applySelectionWithRetry({
        itemId: publication.itemId,
        option: !editable || selectedPrice === null
          ? option
          : {
              ...option,
              promotionPrice: selectedPrice,
              ...(individual ? {
                startDate: option.startDate?.startsWith(start) ? option.startDate : start + "T00:00:00-03:00",
                finishDate: option.finishDate?.startsWith(finish) ? option.finishDate : finish + "T23:59:59-03:00",
              } : {}),
            },
        selectedPrice: editable ? selectedPrice : null,
      });

      if (!result.ok) {
        setFailure(result.message);
        return;
      }

      invalidateOptions([publication.itemId]);
      await onCompleted?.();
      messageApi.success("Promoción aplicada correctamente.");
      onClose();
    } catch {
      setFailure("No pudimos aplicar la promoción.");
    } finally {
      setRunning(false);
      activeRef.current = false;
    }
  }

  return (
    <Modal
      open
      title={<PromotionCampaignTag option={option} />}
      width={620}
      closable={!running}
      keyboard={!running}
      mask={{ closable: !running }}
      onCancel={running ? undefined : onClose}
      styles={{
        body: { maxHeight: "65vh", overflowY: "auto" },
        footer: {
          position: "sticky",
          bottom: 0,
          zIndex: 2,
          marginTop: 16,
          padding: "12px 0 0",
          background: "#fff",
          borderTop: "1px solid #f0f0f0",
        },
      }}
      footer={(
        <Button
          type="primary"
          loading={running}
          disabled={!canParticipate || running}
          onClick={() => void participate()}
        >
          {individual ? "Confirmar participación" : "Participar"}
        </Button>
      )}
    >
      {contextHolder}
      <Space orientation="vertical" size="middle" style={{ width: "100%" }}>
        <div>
          <Typography.Text strong>{titlePresentation.title}</Typography.Text>
          <Space size="small" wrap style={{ display: "flex", marginTop: 6 }}>
            {titlePresentation.size ? (
              <PublicationSizeTag size={titlePresentation.size} />
            ) : null}
            <Typography.Text type="secondary">{publication.itemId}</Typography.Text>
          </Space>
        </div>

        <Space orientation="vertical" size={4} style={{ width: "100%" }}>
          <PriceLine label="Precio actual" value={money(originalPrice)} />
          <PriceLine label="Precio sugerido ML" value={money(option.suggestedPromotionPrice)} />
          <PriceLine label="Precio promocional actual" value={money(option.promotionPrice)} />
          {priceApplied ? (
            <Typography.Text strong type="success">
              Nuevo precio promocional: {money(selectedPrice)}
            </Typography.Text>
          ) : null}
          <PriceLine
            label="Descuento"
            value={percentage(promotionDiscountPercent(originalPrice, displayedPromotionPrice))}
          />
        </Space>

        {editable ? (
          <Space orientation="vertical" size="small" style={{ width: "100%" }}>
            <Typography.Text strong>Modificar precio para esta campaña</Typography.Text>
            <Space wrap>
              <PromotionCurrencyInput
                aria-label="Nuevo precio promocional"
                controls={false}
                disabled={running}
                min={option.minPromotionPrice ?? undefined}
                max={option.maxPromotionPrice ?? undefined}
                status={draftPrice === null || validSelectionPrice(selection, draftPrice) ? undefined : "error"}
                value={draftPrice}
                onChange={(price) => {
                  setDraftPrice(price);
                  setPriceApplied(false);
                }}
                style={{ width: 280 }}
              />
              <Button disabled={!canApplyDraft || running} onClick={applyDraftPrice}>
                {individual ? "Usar precio" : "Aplicar"}
              </Button>
            </Space>
            <Typography.Text>
              Descuento aprox.: {percentage(promotionDiscountPercent(originalPrice, draftPrice))}
            </Typography.Text>
            {individual ? (
              <>
                <Typography.Text type="secondary">
                  Ingresá un precio menor al actual. Mínimo ML {money(option.minPromotionPrice)} · Máximo ML {money(option.maxPromotionPrice)}
                </Typography.Text>
                {priceApplied ? <Typography.Text type="success">Precio elegido para confirmar</Typography.Text> : null}
                {option.mercadoLibreContributionAmount != null && option.mercadoLibreContributionAmount > 0 ? (
                  <PriceLine label="Aporte ML de la oferta original" value={money(option.mercadoLibreContributionAmount)} />
                ) : null}
                {canApplyDraft && draftPrice !== null ? (
                  <PriceQuote key={draftPrice} itemId={publication.itemId} price={draftPrice} />
                ) : null}
                <Space wrap>
                  <label>Desde <input type="date" min={minStart} max={latest || undefined}
                    value={start} disabled={running} onChange={(event) => setStart(event.target.value)} /></label>
                  <label>Hasta <input type="date" min={start || minStart} max={latest || undefined}
                    value={finish} disabled={running} onChange={(event) => setFinish(event.target.value)} /></label>
                </Space>
                {!validDates ? <Typography.Text type="warning">Elegí un período de hasta 14 días dentro de las fechas permitidas.</Typography.Text> : null}
                <Alert type="warning" showIcon title="Cotizar y usar el precio no publican cambios. Confirmar la participación puede reemplazar promociones activas." />
              </>
            ) : null}
            {hasUnappliedDraft && !individual ? (
              <Typography.Text type="warning">Presioná Aplicar para usar este precio.</Typography.Text>
            ) : null}
          </Space>
        ) : null}

        {failure ? <Alert showIcon type="error" title={failure} /> : null}
      </Space>
    </Modal>
  );
}

function PriceQuote({ itemId, price }: Readonly<{ itemId: string; price: number }>) {
  const [quote, setQuote] = useState<Awaited<ReturnType<typeof quotePromotionPrice>> | null>(null);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void quotePromotionPrice(itemId, price)
        .then((result) => { if (active) setQuote(result); })
        .catch(() => { if (active) setQuote({ ok: false, reason: "connection" }); });
    }, 550);
    return () => { active = false; clearTimeout(timer); };
  }, [itemId, price]);

  if (!quote) return <Typography.Text>Calculando cuánto recibís…</Typography.Text>;
  if (!quote.ok) {
    const reasons = {
      commission: "Mercado Libre no devolvió la comisión para este precio.",
      shipping: "Faltan datos de envío o Mercado Libre no pudo cotizarlo.",
      publication: "Faltan datos de la publicación para calcular los cargos.",
      connection: "No se pudo consultar la cotización. Volvé a intentarlo.",
    };
    return <Alert showIcon type="warning" title={reasons[quote.reason]} />;
  }

  return (
    <Space orientation="vertical" size={2}>
      <PriceLine label="Precio promocional" value={money(price)} />
      <PriceLine label="Aporte adicional de ML" value="Sin incluir en la simulación" />
      <PriceLine label="Comisión" value={money(quote.saleFeeAmount)} />
      <PriceLine label="Envío a tu cargo" value={money(quote.shippingCostAmount)} />
      <PriceLine label="Recibís estimado" value={money(quote.estimatedNetAmount)} />
      <Typography.Text type="secondary">
        Antes de retenciones. No se presupone un aporte adicional de Mercado Libre.
      </Typography.Text>
      {quote.incompleteLogistics ? <Typography.Text type="warning">Faltan datos de logística o peso facturable. Los cargos pueden variar.</Typography.Text> : null}
    </Space>
  );
}

function PriceLine({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <Typography.Text>
      <Typography.Text strong>{label}: </Typography.Text>
      {value}
    </Typography.Text>
  );
}
