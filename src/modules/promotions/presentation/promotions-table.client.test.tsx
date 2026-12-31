// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { getPromotionOptions } from "./promotion-options.action";
import { resetPromotionGlobalStore } from "./promotion-global.store";
import { PromotionsTable } from "./promotions-table.client";

vi.mock("./promotion-options.action", () => ({ getPromotionOptions: vi.fn() }));

afterEach(() => {
  cleanup();
  resetPromotionGlobalStore();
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
