// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  updateStatus: vi.fn(),
  getSku: vi.fn(),
  deleteVariation: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/modules/publications/publications.composition.server", () => ({
  createUpdatePublicationCommand: () => ({
    execute: mocks.update,
    updateStatus: mocks.updateStatus,
    getSku: mocks.getSku,
    deleteVariation: mocks.deleteVariation,
  }),
  createGetPublicationByIdQuery: () => ({ execute: mocks.refresh }),
}));

import { deletePublicationVariationAction, updatePublicationAction, updatePublicationStatusAction } from "./update-publication.action";

const input = {
  publicationId: "MLA-1",
  target: { type: "family" as const, familyId: "F1", itemId: "MLA-1" },
  current: { sku: "OLD", price: 10, stock: 2 },
  draft: { sku: "NEW", price: 11, stock: 3 },
};

describe("updatePublicationAction", () => {
  it("confirma el SKU mediante el endpoint específico", async () => {
    mocks.update.mockResolvedValue(true);
    mocks.getSku.mockResolvedValue("NEW");
    mocks.refresh.mockResolvedValue({
      id: "MLA-1",
      title: "Test",
      channel: "MERCADO_LIBRE",
      status: "active",
      thumbnailUrl: null,
      permalink: null,
      price: { from: 11, to: 11, currency: null },
      stock: 3,
      sold: 0,
      attributes: [],
      group: {
        key: "family:F1",
        type: "USER_PRODUCT",
        familyId: "F1",
        userProductId: "UP1",
        itemId: "MLA-1",
        childrenCount: 1,
      },
      variants: [
        {
          id: "MLA-1",
          itemId: "MLA-1",
          userProductId: "UP1",
          label: null,
          title: "Test",
          thumbnailUrl: null,
          status: "active",
          price: { amount: 11, currency: null },
          stock: 3,
          sold: 0,
          sku: "OLD",
          attributes: [],
          permalink: null,
        },
      ],
    });
    await expect(updatePublicationAction(input)).resolves.toMatchObject({
      ok: true,
      confirmed: { sku: "NEW" },
    });
    expect(mocks.getSku).toHaveBeenCalledWith(input.target);
  });

  it("confirma la mutación leyendo nuevamente el detalle", async () => {
    mocks.update.mockResolvedValue(true);
    mocks.refresh.mockResolvedValue({
      id: "MLA-1",
      title: "Test",
      channel: "MERCADO_LIBRE",
      status: "active",
      thumbnailUrl: null,
      permalink: null,
      price: { from: 11, to: 11, currency: null },
      stock: 3,
      sold: 0,
      attributes: [],
      group: {
        key: "family:F1",
        type: "USER_PRODUCT",
        familyId: "F1",
        userProductId: "UP1",
        itemId: "MLA-1",
        childrenCount: 1,
      },
      variants: [
        {
          id: "MLA-1",
          itemId: "MLA-1",
          userProductId: "UP1",
          label: null,
          title: "Test",
          thumbnailUrl: null,
          status: "active",
          price: { amount: 11, currency: null },
          stock: 3,
          sold: 0,
          sku: "NEW",
          attributes: [],
          permalink: null,
        },
      ],
    });
    await expect(updatePublicationAction(input)).resolves.toMatchObject({
      ok: true,
      confirmed: { sku: "NEW", price: 11, stock: 3 },
    });
    expect(mocks.refresh).toHaveBeenCalledWith("MLA-1");
  });

  it("confirma el precio base del MLA elegido aunque tenga una promoción", async () => {
    mocks.update.mockResolvedValue(true);
    mocks.refresh.mockResolvedValue({
      price: { from: 8 },
      variants: [
        { itemId: "MLA-2", standardPrice: 15, price: { amount: 11 } },
        { itemId: "MLA-1", standardPrice: 11, price: { amount: 8 } },
      ],
    });
    const change = { ...input, draft: { ...input.current, price: 11 } };
    await expect(updatePublicationAction(change)).resolves.toMatchObject({
      ok: true, confirmed: { price: 11 },
    });
  });

  it("no usa el precio general si falta el MLA seleccionado", async () => {
    mocks.update.mockResolvedValue(true);
    mocks.refresh.mockResolvedValue({
      price: { from: 11 },
      attributes: [],
      variants: [{ itemId: "MLA-2", price: { amount: 11 } }],
    });
    const change = { ...input, draft: { ...input.current, price: 11 } };
    await expect(updatePublicationAction(change)).resolves.toMatchObject({
      ok: true, confirmed: { price: null },
    });
  });

  it("no lee de nuevo si el comando no detecta cambios", async () => {
    mocks.update.mockResolvedValue(false);
    mocks.refresh.mockClear();
    await expect(updatePublicationAction(input)).resolves.toMatchObject({
      ok: true,
      confirmed: {},
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("devuelve error y no confirma datos cuando NestJS rechaza la mutación", async () => {
    mocks.update.mockRejectedValue(new Error("backend failure"));
    mocks.refresh.mockClear();
    await expect(updatePublicationAction(input)).resolves.toMatchObject({
      ok: false,
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("reintenta cuando Mercado Libre propaga el valor con demora", async () => {
    mocks.update.mockResolvedValue(true);
    const stale = {
      id: "MLA-1",
      title: "Test",
      channel: "MERCADO_LIBRE",
      status: "active",
      thumbnailUrl: null,
      permalink: null,
      price: { from: 10, to: 10, currency: null },
      stock: 2,
      sold: 0,
      attributes: [],
      group: {
        key: "family:F1",
        type: "USER_PRODUCT",
        familyId: "F1",
        userProductId: "UP1",
        itemId: "MLA-1",
        childrenCount: 1,
      },
      variants: [
        {
          id: "MLA-1",
          itemId: "MLA-1",
          userProductId: "UP1",
          label: null,
          title: "Test",
          thumbnailUrl: null,
          status: "active",
          price: { amount: 10, currency: null },
          stock: 2,
          sold: 0,
          sku: "OLD",
          attributes: [],
          permalink: null,
        },
      ],
    };
    const fresh = {
      ...stale,
      price: { from: 11, to: 11, currency: null },
      stock: 3,
      variants: [
        {
          ...stale.variants[0],
          price: { amount: 11, currency: null },
          stock: 3,
          sku: "NEW",
        },
      ],
    };
    mocks.refresh.mockReset().mockResolvedValueOnce(stale).mockResolvedValueOnce(fresh);
    await expect(updatePublicationAction(input)).resolves.toMatchObject({
      ok: true,
      confirmed: { sku: "NEW", price: 11, stock: 3 },
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it("reintenta el estado hasta confirmar paused", async () => {
    mocks.updateStatus.mockResolvedValue(undefined);
    const stale = {
      id: "MLA-1",
      title: "Test",
      channel: "MERCADO_LIBRE",
      status: "active",
      thumbnailUrl: null,
      permalink: null,
      price: null,
      stock: 1,
      sold: 0,
      attributes: [],
      group: {
        key: "item:MLA-1",
        type: "LEGACY",
        familyId: null,
        userProductId: null,
        itemId: "MLA-1",
        childrenCount: 0,
      },
      variants: [],
    };
    const paused = { ...stale, status: "paused" };
    mocks.refresh.mockReset().mockResolvedValueOnce(stale).mockResolvedValueOnce(paused);
    await expect(
      updatePublicationStatusAction({
        publicationId: "MLA-1",
        target: { type: "legacy", itemId: "MLA-1", variationId: null },
        status: "paused",
      }),
    ).resolves.toEqual({ ok: true, confirmed: "paused" });
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });
});

describe("deletePublicationVariationAction", () => {
  it("elimina una variante legacy por itemId y variationId", async () => {
    mocks.deleteVariation.mockResolvedValue(undefined);
    await expect(
      deletePublicationVariationAction({
        publicationId: "MLA123",
        publicationType: "LEGACY",
        itemId: "MLA123",
        variationId: 456,
      }),
    ).resolves.toEqual({ ok: true });
    expect(mocks.deleteVariation).toHaveBeenCalledWith("MLA123", 456);
  });

  it("no trata USER_PRODUCT como una variante legacy", async () => {
    mocks.deleteVariation.mockClear();
    await expect(
      deletePublicationVariationAction({
        publicationId: "family:F1",
        publicationType: "USER_PRODUCT",
        itemId: "MLA123",
        variationId: 456,
      }),
    ).resolves.toMatchObject({
      ok: false,
      code: "USER_PRODUCT_VARIATION_DELETE_NOT_SUPPORTED",
    });
    expect(mocks.deleteVariation).not.toHaveBeenCalled();
  });
});
