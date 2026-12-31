// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { getPromotionOptions } from "./promotion-options.action";
import { resetPromotionGlobalStore } from "./promotion-global.store";
import { isApplicablePromotionOption, PromotionsTable } from "./promotions-table.client";

vi.mock("./promotion-options.action", () => ({ getPromotionOptions: vi.fn() }));

afterEach(() => {
  cleanup();
  resetPromotionGlobalStore();
});

it("permite marcar y desmarcar un descuento individual antes de elegir fechas", async () => {
  const candidate = {
    id: null, offerId: null, type: "PRICE_DISCOUNT", name: null, status: "candidate",
    originalPrice: 25000, promotionPrice: null, minPromotionPrice: null,
    maxPromotionPrice: null, suggestedPromotionPrice: null, requiresPriceSelection: true,
    discountPercent: null, sellerDiscountAmount: null, mercadoLibreBaseContributionAmount: null,
    mercadoLibreBoostAmount: null, mercadoLibreContributionAmount: null,
    estimatedNetAmount: null, suggestedEstimatedNetAmount: null, startDate: null,
    finishDate: null, canApply: true, canRemove: false, saleEstimate: null,
  };
  expect(isApplicablePromotionOption(candidate)).toBe(true);
  vi.mocked(getPromotionOptions).mockResolvedValue([candidate]);
  const publication = {
    itemId: "MLA123", familyId: null, title: "Remera negra", size: "M",
    thumbnail: null, sku: null, stock: 4, freeShipping: null, installmentLabel: null,
    price: 25000, currentPromotion: null, hasActivePromotion: false,
  };
  render(<PromotionsTable directParticipation loadAllOnMount showReadOnlyOptions
    page={{ publications: [publication], done: true, nextCursor: null, count: 1 }}
    selectedForRemoval={{}} onToggleRemoval={vi.fn()} />);
  const checkbox = await screen.findByRole("checkbox", { name: /Seleccionar Descuento individual/ });
  expect(checkbox).toBeEnabled();
  fireEvent.click(checkbox);
  expect(checkbox).toBeChecked();
  fireEvent.click(checkbox);
  expect(checkbox).not.toBeChecked();
  const dated = { ...candidate, startDate: "2027-01-01", finishDate: "2027-01-07" };
  expect(isApplicablePromotionOption(dated)).toBe(true);
  expect(isApplicablePromotionOption({ ...dated, canApply: false })).toBe(false);
});

it("conserva el talle al cargar una promoción sin acciones disponibles", async () => {
  const publication = {
    itemId: "MLA123", familyId: null, title: "Remera negra", size: "M",
    thumbnail: null, sku: null, stock: 4, freeShipping: null, installmentLabel: null,
    price: 25000, currentPromotion: null, hasActivePromotion: false,
  };
  vi.mocked(getPromotionOptions).mockResolvedValue([{
    id: "DEAL-1", offerId: null, type: "DEAL", name: "Verano", status: "candidate",
    originalPrice: 25000, promotionPrice: null, minPromotionPrice: null,
    maxPromotionPrice: null, suggestedPromotionPrice: null, requiresPriceSelection: null,
    discountPercent: null, sellerDiscountAmount: null, mercadoLibreBaseContributionAmount: null,
    mercadoLibreBoostAmount: null, mercadoLibreContributionAmount: null,
    estimatedNetAmount: null, suggestedEstimatedNetAmount: null, startDate: null,
    finishDate: null, canApply: false, canRemove: false, saleEstimate: null,
  }]);

  render(
    <PromotionsTable
      directParticipation
      loadAllOnMount
      showReadOnlyOptions
      page={{ publications: [publication], done: true, nextCursor: null, count: 1 }}
      selectedForRemoval={{}}
      onToggleRemoval={vi.fn()}
    />,
  );

  expect(await screen.findByText("Solo lectura")).toBeInTheDocument();
  expect(screen.getByText("Talle M")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Participar" })).not.toBeInTheDocument();
  expect(screen.getByText("Verano")).toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: /Verano/ })).toBeDisabled();
});
