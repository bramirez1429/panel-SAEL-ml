"use client";

import { Alert, Button, Modal } from "antd";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { applySelectionWithRetry } from "./apply-selection-with-retry.client";
import {
  pendingExecutions,
  PromotionExecutionProgress,
  PromotionFinalSummary,
  type PromotionExecution,
} from "./promotion-bulk-execution";
import { PromotionBulkPriceEditor } from "./promotion-bulk-price-editor.client";
import {
  applyCampaignPrice,
  canEditPromotionPrice,
  initialCampaignPriceExclusions,
  initialPromotionPrices,
  hasPendingPromotionOperation,
  promotionCampaignKey,
  validSelectionPrice,
  type CampaignPriceExclusions,
  type CampaignPrices,
  type CampaignPriceWarnings,
} from "./promotion-bulk-price.helpers";
import type { SelectedPromotion } from "./promotion-global.store";
import { usePromotionGlobalStore } from "./promotion-global.store";

type Props = Readonly<{
  selections: readonly SelectedPromotion[];
  onClose: () => void;
  onCompleted?: () => void | Promise<void>;
}>;

export function PromotionBulkApplicationModal({ selections, onClose, onCompleted }: Props) {
  const router = useRouter();
  const activeRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [campaignPrices, setCampaignPrices] = useState<CampaignPrices>({});
  const [campaignPriceApplied, setCampaignPriceApplied] = useState<Readonly<Record<string, boolean>>>({});
  const [prices, setPrices] = useState(() => initialPromotionPrices(selections));
  const [excludedFromCampaign, setExcludedFromCampaign] = useState<CampaignPriceExclusions>(
    () => initialCampaignPriceExclusions(selections),
  );
  const [campaignWarnings, setCampaignWarnings] = useState<CampaignPriceWarnings>({});
  const [executions, setExecutions] = useState<readonly PromotionExecution[]>(
    () => pendingExecutions(selections),
  );
  const removeSelections = usePromotionGlobalStore((state) => state.removeSelections);
  const invalidateOptions = usePromotionGlobalStore((state) => state.invalidateOptions);
  const [start, setStart] = useState("");
  const [finish, setFinish] = useState("");
  const undated = selections.filter(({ option }) =>
    option.type === "PRICE_DISCOUNT" && option.status === "candidate" &&
    option.canApply && (!option.startDate || !option.finishDate));
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(new Date());
  const validPeriod = Boolean(start && finish && start >= today && finish >= start &&
    Date.parse(finish) - Date.parse(start) < 14 * 86400000 &&
    undated.every(({ option }) =>
      (!option.startDate || start >= option.startDate.slice(0, 10)) &&
      (!option.finishDate || finish <= option.finishDate.slice(0, 10))));
  const missingPeriod = undated.length > 0 && !validPeriod;
  const pendingSelections = selections.filter((selection) =>
    hasPendingPromotionOperation(selection, prices[selection.key] ?? null))
    .map((selection) => {
      if (!undated.includes(selection) || !validPeriod) return selection;
      const { option } = selection;
      return {
        ...selection,
        option: {
          ...option,
          startDate: option.startDate?.startsWith(start) ? option.startDate : start + "T00:00:00-03:00",
          finishDate: option.finishDate?.startsWith(finish) ? option.finishDate : finish + "T23:59:59-03:00",
        },
      };
    });
  const hasUnappliedCampaignPrice = Object.entries(campaignPrices).some(
    ([campaignKey, price]) => (
      price !== null && campaignPriceApplied[campaignKey] !== true
    ),
  );
  const itemCounts = new Map<string, number>();
  for (const selection of pendingSelections) itemCounts.set(selection.itemId, (itemCounts.get(selection.itemId) ?? 0) + 1);
  const conflictingItems = [...itemCounts].filter(([, count]) => count > 1).map(([itemId]) => itemId);
  const canConfirm = !missingPeriod && pendingSelections.length > 0 && !hasUnappliedCampaignPrice && conflictingItems.length === 0;
  const processed = executions.filter((execution) => (
    execution.status === "success" || execution.status === "error"
  )).length;
  const successes = executions.filter((execution) => execution.status === "success");
  const failures = executions.filter((execution) => execution.status === "error");

  function applyPriceToCampaign(campaignKey: string): void {
    const campaignSelections = selections.filter(
      (selection) => promotionCampaignKey(selection) === campaignKey,
    );
    const result = applyCampaignPrice(
      campaignSelections,
      prices,
      excludedFromCampaign,
      campaignPrices[campaignKey] ?? null,
    );
    setPrices(result.prices);
    setCampaignWarnings((current) => ({
      ...withoutKeys(current, campaignSelections.map((selection) => selection.key)),
      ...result.warnings,
    }));
    setCampaignPriceApplied((current) => ({ ...current, [campaignKey]: true }));
  }

  function changeCampaignPrice(campaignKey: string, price: number | null): void {
    const campaignSelectionKeys = selections
      .filter((selection) => promotionCampaignKey(selection) === campaignKey)
      .map((selection) => selection.key);
    setCampaignPrices((current) => ({ ...current, [campaignKey]: price }));
    setCampaignPriceApplied((current) => ({ ...current, [campaignKey]: false }));
    setCampaignWarnings((current) => withoutKeys(current, campaignSelectionKeys));
  }

  function changePrice(key: string, price: number | null): void {
    const selection = selections.find((item) => item.key === key);
    setPrices((current) => ({ ...current, [key]: price }));
    setCampaignWarnings((current) => withoutKey(current, key));
    if (selection) {
      const campaignKey = promotionCampaignKey(selection);
      setCampaignPriceApplied((current) => ({ ...current, [campaignKey]: false }));
    }
  }

  function changeCampaignExclusion(key: string, excluded: boolean): void {
    const selection = selections.find((item) => item.key === key);
    if (!selection) return;
    const campaignKey = promotionCampaignKey(selection);

    setExcludedFromCampaign((current) => ({ ...current, [key]: excluded }));
    setCampaignWarnings((current) => withoutKey(current, key));
    setCampaignPriceApplied((current) => ({ ...current, [campaignKey]: false }));
  }

  async function confirmSelections(): Promise<void> {
    if (activeRef.current || !canConfirm) return;

    activeRef.current = true;
    setRunning(true);

    const completed: PromotionExecution[] = pendingExecutions(pendingSelections);

    try {
      for (let index = 0; index < pendingSelections.length; index += 1) {
        const selection = pendingSelections[index];
        if (!selection) continue;

        completed[index] = {
          selection,
          status: "processing",
          message: null,
        };

        setExecutions([...completed]);

        try {
          const editablePrice = canEditPromotionPrice(selection.option);
          const selectedPrice = editablePrice ? prices[selection.key] ?? null : null;
          const result = await applySelectionWithRetry({
            itemId: selection.itemId,
            option: !editablePrice || selectedPrice === null
              ? selection.option
              : { ...selection.option, promotionPrice: selectedPrice },
            selectedPrice,
          });

          completed[index] = result.ok
            ? { selection, status: "success", message: result.confirmedPrice == null ? null : `Precio confirmado: ${result.confirmedPrice.toLocaleString("es-AR")}` }
            : { selection, status: "error", message: result.message };
        } catch {
          completed[index] = {
            selection,
            status: "error",
            message: "No pudimos completar esta promoción. Continuamos con la siguiente.",
          };
        }

        setExecutions([...completed]);
      }

      const successfulKeys = completed
        .filter((execution) => execution.status === "success")
        .map((execution) => execution.selection.key);
      const attemptedItemIds = completed.map((execution) => execution.selection.itemId);

      removeSelections(successfulKeys);
      invalidateOptions([...new Set(attemptedItemIds)]);
      try {
        if (attemptedItemIds.length > 0) await onCompleted?.();
      } catch {}
      try {
        router.refresh();
      } catch {}
      setFinished(true);
    } finally {
      setRunning(false);
      activeRef.current = false;
    }
  }

  return (
    <Modal
      title={finished ? "Proceso completado" : "Promociones seleccionadas"}
      open
      width={900}
      styles={{ body: { maxHeight: "70vh", overflowY: "auto" } }}
      onCancel={running ? undefined : onClose}
      closable={!running}
      mask={{ closable: !running }}
      keyboard={!running}
      footer={finished
        ? <Button type="primary" onClick={onClose}>Listo</Button>
        : running
          ? null
          : (
            canConfirm
              ? <Button type="primary" onClick={() => void confirmSelections()}>Confirmar {pendingSelections.length} promociones</Button>
              : <span>{missingPeriod ? "Completá las fechas del descuento individual" : conflictingItems.length ? "Elegí una sola campaña por publicación" : "No hay cambios pendientes para guardar"}</span>
          )}
    >
      {!finished && !running && undated.length > 0 ? (
        <fieldset style={{ marginBottom: 12 }}>
          <legend>Descuento individual · solo para las ofertas sin período completo</legend>
          <label>Desde <input type="date" min={today} value={start}
            onChange={(event) => setStart(event.target.value)} /></label>{" "}
          <label>Hasta <input type="date" min={start || today} value={finish}
            onChange={(event) => setFinish(event.target.value)} /></label>
          <p>Elegí hasta 14 días dentro del período permitido por Mercado Libre. Confirmar puede reemplazar promociones activas.</p>
        </fieldset>
      ) : null}
      {!finished && !running && conflictingItems.length > 0 ? <Alert showIcon type="warning" title="Hay publicaciones con más de una campaña seleccionada" description={"Cerrá esta ventana y dejá una sola campaña por MLA. El panel reemplaza promociones activas. Publicaciones: " + conflictingItems.join(", ")} style={{ marginBottom: 12 }} /> : null}
      {finished ? (
        <PromotionFinalSummary successes={successes} failures={failures} />
      ) : running ? (
        <PromotionExecutionProgress
          executions={executions}
          processed={processed}
          total={pendingSelections.length}
        />
      ) : (
        <PromotionBulkPriceEditor
          selections={selections}
          prices={prices}
          campaignPrices={campaignPrices}
          excludedFromCampaign={excludedFromCampaign}
          campaignWarnings={campaignWarnings}
          campaignPriceApplied={campaignPriceApplied}
          onCampaignPriceChange={changeCampaignPrice}
          onApplyCampaignPrice={applyPriceToCampaign}
          onPriceChange={changePrice}
          onExcludedFromCampaignChange={changeCampaignExclusion}
        />
      )}
    </Modal>
  );
}

function withoutKeys<T>(record: Readonly<Record<string, T>>, keys: readonly string[]) {
  return keys.reduce((current, key) => withoutKey(current, key), record);
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string) {
  if (!(key in record)) return record;
  const next = { ...record };
  delete next[key];
  return next;
}
