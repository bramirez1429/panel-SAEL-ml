import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";

import type { PublicationWorkspaceItem } from "../domain/publication-workspace.model";
import { PublicationPromotionWorkspace } from "./publication-promotion-workspace.client";

afterEach(cleanup);

const child = (itemId: string, status: string): PublicationWorkspaceItem => ({
  imageUrl: "https://images.example.com/" + itemId + ".jpg", thumbnailUrl: null, title: `Remera ${itemId}`, itemId,
  familyId: "456", model: "VARIANT_PRICING", sku: `SKU-${itemId}`,
  status, stock: itemId === "MLA1" ? 4 : 2,
  sold: itemId === "MLA1" ? 12 : 4,
  price: 45_000, standardPrice: 45_000, regularPrice: 56_250, listingTypeId: "gold_special", currency: "ARS",
  hasActivePromotion: itemId === "MLA1",
  promotionDiscountPercent: itemId === "MLA1" ? 20 : null,
  installmentLabel: itemId === "MLA1" ? "6 cuotas" : null,
  attributes: [
    { id: "COLOR", name: "Color", value: "Negro" },
    { id: "SIZE", name: "Talle", value: itemId === "MLA1" ? "S" : "M" },
  ],
});

const successfulSave = vi.fn().mockResolvedValue({ ok: true, confirmed: {} });
const successfulStatus = vi.fn().mockResolvedValue({ ok: true, confirmed: "active" });
const successfulTitle = vi.fn().mockImplementation(async ({ title }) => ({ ok: true, title }));

describe("PublicationPromotionWorkspace", () => {
  it("muestra el buscador moderno y permite enfocarlo con Ctrl+K", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    renderWorkspace(onSearch, vi.fn());

    expect(screen.getByRole("heading", { name: "Publicación y promoción" })).toBeInTheDocument();
    expect(screen.getByText("CENTRO DE GESTIÓN · MERCADO LIBRE")).toBeInTheDocument();
    expect(screen.getByText("Family ID")).toBeInTheDocument();
    const input = screen.getByRole("searchbox", { name: "Buscar publicación" });
    await user.keyboard("{Control>}k{/Control}");
    expect(input).toHaveFocus();
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("muestra el buscador sin el botón + y mantiene la lupa integrada", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    renderWorkspace(onSearch, vi.fn());

    const input = screen.getByRole("searchbox", { name: "Buscar publicación" });
    expect(input).toHaveAttribute("placeholder", "Buscá una publicación por nombre o código…");
    expect(screen.queryByRole("button", { name: "Opciones de búsqueda" })).not.toBeInTheDocument();
    const lupa = screen.getByRole("button", { name: "Buscar" });
    expect(lupa.querySelector("svg")).not.toBeNull();

    await user.type(input, "MLA123456789{Enter}");
    expect(onSearch).toHaveBeenCalledWith("MLA123456789");
  });

  it("mantiene la búsqueda mediante Enter desde el campo principal", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockResolvedValue({
      status: "success",
      searchType: "TITLE",
      query: "remera",
      items: [],
    });
    renderWorkspace(onSearch, vi.fn());

    await user.type(screen.getByRole("searchbox", { name: "Buscar publicación" }), "remera{Enter}");
    expect(onSearch).toHaveBeenCalledWith("remera");
    expect(await screen.findByText("No encontramos publicaciones.")).toBeInTheDocument();
  });

  it("reemplaza el botón de texto por una lupa integrada que también busca al hacer clic", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockResolvedValue({
      status: "success",
      searchType: "TITLE",
      query: "remera",
      items: [],
    });
    renderWorkspace(onSearch, vi.fn());

    const lupa = screen.getByRole("button", { name: "Buscar" });
    expect(lupa).toHaveAttribute("aria-label", "Buscar");
    expect(lupa).not.toHaveTextContent("Buscar");
    expect(lupa.querySelector("svg")).not.toBeNull();

    await user.type(screen.getByRole("searchbox", { name: "Buscar publicación" }), "remera");
    await user.click(lupa);

    expect(onSearch).toHaveBeenCalledWith("remera");
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(await screen.findByText("No encontramos publicaciones.")).toBeInTheDocument();
  });

  it("centra el buscador al iniciar y muestra resultados debajo después de buscar", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockResolvedValue({
      status: "success",
      searchType: "TITLE",
      query: "remera",
      items: [
        { itemId: "MLA101", familyId: "456", userProductId: null, title: "Remera negra", imageUrl: null, price: 100, currency: "ARS", status: "active", stock: 4 },
        { itemId: "MLA102", familyId: "456", userProductId: null, title: "Remera blanca", imageUrl: null, price: 100, currency: "ARS", status: "active", stock: 3 },
      ],
    });
    const onSelect = vi.fn();
    renderWorkspace(onSearch, onSelect);

    expect(screen.getByRole("main")).toHaveAttribute("data-layout", "landing");
    expect(screen.getByText("Buscá una publicación para comenzar.")).toBeInTheDocument();

    await search(user, "remera");

    expect(await screen.findByRole("heading", { name: "Resultados de publicaciones" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveAttribute("data-layout", "results");
    expect(screen.getByRole("searchbox", { name: "Buscar publicación" })).toHaveValue("remera");
    expect(screen.getByText("Remera negra")).toBeInTheDocument();
    expect(screen.getByText("Remera blanca")).toBeInTheDocument();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("muestra un solo indicador y permite limpiar una búsqueda en curso", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockImplementation(() => new Promise(() => {}));
    renderWorkspace(onSearch, vi.fn());
    await user.type(screen.getByRole("searchbox", { name: "Buscar publicación" }), "456{Enter}");
    expect(screen.getAllByText("Consultando publicación…")).toHaveLength(1);
    expect(screen.queryByText("Búsqueda por familia")).not.toBeInTheDocument();
    expect(onSearch).toHaveBeenCalledTimes(1);
    await user.clear(screen.getByRole("searchbox", { name: "Buscar publicación" }));
    expect(screen.getByText("Buscá una publicación para comenzar.")).toBeInTheDocument();
  });

  it("no hace requests con una búsqueda vacía", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const onSelect = vi.fn();
    renderWorkspace(onSearch, onSelect);
    await user.click(screen.getByRole("button", { name: "Buscar" }));
    expect(onSearch).not.toHaveBeenCalled();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("muestra estado vacío sin convertirlo en error", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockResolvedValue({
      status: "success",
      searchType: "TITLE",
      query: "Sin resultados",
      items: [],
    });
    renderWorkspace(onSearch, vi.fn());

    await search(user, "Sin resultados");

    expect(
      await screen.findByText("No encontramos publicaciones."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("No pudimos consultar la publicación."),
    ).not.toBeInTheDocument();
  });

  it("muestra estado de error cuando la API falla realmente", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockRejectedValue(new Error("API unavailable"));
    renderWorkspace(onSearch, vi.fn());

    await search(user, "Remera");

    expect(
      await screen.findByText("No pudimos consultar la publicación."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("No encontramos publicaciones."),
    ).not.toBeInTheDocument();
  });

  it("muestra todos los MLA hijos con campos editables y el switch correcto", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockResolvedValue({
      status: "success", searchType: "FAMILY", query: "456",
      items: [
        { itemId: "MLA1", familyId: "456", userProductId: "MLAU1", title: "Remera MLA1", imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 4 },
        { itemId: "MLA2", familyId: "456", userProductId: "MLAU2", title: "Remera MLA2", imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 2 },
      ],
    });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success",
      selection: { type: "family", familyId: "456", familyName: "Remeras Miami", imageUrl: null, children: [child("MLA1", "active"), child("MLA2", "paused")] },
    });
    renderWorkspace(onSearch, onSelect);
    await search(user, "456");

    expect(onSelect).toHaveBeenCalledWith({ familyId: "456" });
    const familyHeading = await screen.findByRole("heading", { name: "Publicaciones de la familia" });
    expect(familyHeading).toBeInTheDocument();
    expect(screen.getByText("Búsqueda por familia")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Buscar publicación" })).toHaveValue("456");

    // Three sections are separate: search, tabs/replication, and family content.
    const unifiedLayout = screen.getByTestId("publication-search-and-tabs");
    const searchModule = screen.getByRole("region", { name: "Búsqueda de publicaciones y promociones" });
    const tabModule = screen.getByRole("tablist").closest(".ant-tabs-nav");
    const contentModule = screen.getByTestId("publication-content-module");
    expect(searchModule.parentElement).toBe(unifiedLayout);
    expect(tabModule).not.toBeNull();
    expect(contentModule.closest(".ant-tabs-content-holder")).not.toBeNull();
    expect(tabModule).not.toContainElement(familyHeading);
    expect(contentModule).toContainElement(familyHeading);
    expect(contentModule).toContainElement(screen.getByText("Family ID: 456"));
    expect(contentModule).toContainElement(screen.getByRole("button", { name: "Abrir Negro" }));
    expect(contentModule).toContainElement(screen.getByRole("button", { name: "Abrir Blanco" }));
    expect(screen.getByRole("button", { name: "Abrir Negro" }))
      .toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("img", { name: "Imagen de Negro" })).toBeInTheDocument();
    expect(screen.queryByLabelText("SKU de MLA1")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Abrir Negro" }));
    expect(screen.getByText("MLA1")).toBeInTheDocument();
    expect(screen.getByText("MLA2")).toBeInTheDocument();
    expect(screen.getByLabelText("SKU de MLA1")).toHaveValue("SKU-MLA1");
    expect(screen.getByLabelText("Stock de MLA1")).toHaveValue("4");
    expect(screen.getByRole("table", { name: "Variantes por talle" })).toBeInTheDocument();
    expect(screen.getByLabelText("SKU de MLA1")).toHaveAttribute("readonly");
    expect(screen.getByTitle("Remera MLA1")).toHaveTextContent("S");
    expect(screen.getByRole("switch", { name: "Estado de MLA1" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Estado de MLA2" })).not.toBeChecked();
    expect(screen.getByText("Total vendidos: 16")).toBeInTheDocument();
    expect(screen.getAllByText("$ 45.000")).toHaveLength(2);
    expect(screen.getByText("20% OFF")).toBeInTheDocument();
    expect(screen.getByText("Sin promoción")).toBeInTheDocument();
    expect(screen.getByText("6 cuotas")).toBeInTheDocument();
  });

  it("separa colores, conserva editores al reabrir y no ejecuta consultas extra", async () => {
    const user = userEvent.setup();
    const children = [
      { ...child("MLA1", "active"), title: "Remera Mujer Negro S" },
      {
        ...child("MLA2", "active"),
        title: "Remera Mujer Blanco M",
        attributes: [
          { id: "COLOR", name: "Color", value: "Negro" },
          { id: "SIZE", name: "Talle", value: "M" },
        ],
      },
    ];
    const onSearch = vi.fn().mockResolvedValue({
      status: "success", searchType: "FAMILY", query: "456",
      items: children.map((item) => ({
        itemId: item.itemId, familyId: "456", userProductId: null,
        title: item.title, imageUrl: item.imageUrl, price: item.price,
        currency: item.currency, status: item.status, stock: item.stock,
      })),
    });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success",
      selection: {
        type: "family", familyId: "456", familyName: "Remeras",
        imageUrl: null, children,
      },
    });
    renderWorkspace(onSearch, onSelect);
    await search(user, "456");

    expect(screen.getByRole("button", { name: "Abrir Negro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir Blanco" })).toBeInTheDocument();
    expect(screen.queryByLabelText("SKU de MLA1")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("SKU de MLA2")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Abrir Negro" }));
    expect(screen.getByLabelText("SKU de MLA1")).toBeInTheDocument();
    expect(screen.queryByLabelText("SKU de MLA2")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cerrar Negro" }));
    expect(screen.getByLabelText("SKU de MLA1")).not.toBeVisible();
    await user.click(screen.getByRole("button", { name: "Abrir Negro" }));
    expect(screen.getByLabelText("SKU de MLA1")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Abrir Blanco" }));
    expect(screen.getByLabelText("SKU de MLA2")).toBeVisible();

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(successfulSave).not.toHaveBeenCalled();
    expect(successfulStatus).not.toHaveBeenCalled();
  });

  it("guarda solo los precios distintos del color elegido y refresca los talles abiertos", async () => {
    const user = userEvent.setup();
    const negro = child("MLA1", "active");
    const otroTalle = { ...child("MLA2", "active"), standardPrice: 32_999.9 };
    const blanco = { ...child("MLA3", "active"), title: "Remera Blanco M", attributes: [{ id: "COLOR", name: "Color", value: "Blanco" }] };
    const children = [negro, otroTalle, blanco];
    const selection = { type: "family", familyId: "456", familyName: "Remeras", imageUrl: null, children };
    const onSearch = vi.fn().mockResolvedValue({ status: "success", searchType: "FAMILY", query: "456", items: children });
    const onSelect = vi.fn()
      .mockResolvedValueOnce({ status: "success", selection })
      .mockResolvedValue({ status: "success", selection: {
        ...selection, children: [{ ...negro, standardPrice: 32_999.9 }, otroTalle, blanco],
      } });
    const onSave = vi.fn().mockResolvedValue({ ok: true, confirmed: { price: 32_999.9 } });
    renderWorkspace(onSearch, onSelect, { onSave });
    await search(user, "456");
    await user.click(await screen.findByRole("button", { name: "Abrir Negro" }));
    await user.click(screen.getByRole("button", { name: "Editar precio de la variante Negro" }));
    const field = await screen.findByLabelText("Nuevo precio de Negro");
    expect(field).toHaveValue("");
    await user.type(field, "32.999,90");
    await user.click(screen.getByRole("button", { name: "Guardar precio" }));
    await waitFor(() => expect(screen.getByLabelText("Precio de MLA1")).toHaveValue("32999.9"));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      publicationId: "MLA1",
      target: { type: "family", familyId: "456", itemId: "MLA1" },
      current: { sku: negro.sku, stock: negro.stock, price: 45_000 },
      draft: { sku: negro.sku, stock: negro.stock, price: 32_999.9 },
    });
    await user.click(screen.getByRole("button", { name: "Abrir Blanco" }));
    expect(screen.getByLabelText("Precio de MLA3")).toHaveValue("45000");
  });

  it("permite cambiar un solo talle sin tocar los demás del mismo color", async () => {
    const user = userEvent.setup();
    const children = [child("MLA1", "active"), child("MLA2", "active")];
    const onSearch = vi.fn().mockResolvedValue({ status: "success", searchType: "FAMILY", query: "456", items: children });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success", selection: { type: "family", familyId: "456", familyName: "Remeras", imageUrl: null, children },
    });
    const onSave = vi.fn().mockResolvedValue({ ok: true, confirmed: { price: 34_500 } });
    renderWorkspace(onSearch, onSelect, { onSave });
    await search(user, "456");
    await user.click(await screen.findByRole("button", { name: "Abrir Negro" }));
    await user.click(screen.getByRole("button", { name: "Editar tabla" }));
    const field = screen.getByLabelText("Precio de MLA2");
    fireEvent.change(field, { target: { value: "34.500" } });
    fireEvent.blur(field);
    expect(onSave).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guardar en ML" }));
    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(2));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      target: { type: "family", familyId: "456", itemId: "MLA2" },
      draft: { sku: "SKU-MLA2", stock: 2, price: 34_500 },
    }));
    expect(screen.getByLabelText("Precio de MLA1")).toHaveValue("45000");
  });

  it("no aplica importes inválidos y muestra qué MLA quedó sin confirmar", async () => {
    const user = userEvent.setup();
    const children = [child("MLA1", "active"), child("MLA2", "active")];
    const onSearch = vi.fn().mockResolvedValue({ status: "success", searchType: "FAMILY", query: "456", items: children });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success", selection: { type: "family", familyId: "456", familyName: "Remeras", imageUrl: null, children },
    });
    const onSave = vi.fn()
      .mockResolvedValueOnce({ ok: true, confirmed: { price: 30_000 } })
      .mockResolvedValueOnce({ ok: true, confirmed: { price: 45_000 } });
    renderWorkspace(onSearch, onSelect, { onSave });
    await search(user, "456");
    await user.click(await screen.findByRole("button", { name: "Editar precio de la variante Negro" }));
    const field = await screen.findByLabelText("Nuevo precio de Negro");
    const save = screen.getByRole("button", { name: "Guardar precio" });
    expect(save).toBeDisabled();
    await user.clear(field);
    await user.type(field, "0{Enter}");
    expect(save).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, "30000");
    await user.click(save);
    expect(await screen.findByText(/Sin confirmar en Mercado Libre · MLA2/)).toBeVisible();
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it("una búsqueda por MLA muestra solamente esa publicación", async () => {
    const user = userEvent.setup();
    const publication = { ...child("MLA1", "active"), familyId: null, model: "SHARED" as const };
    const onSearch = vi.fn().mockResolvedValue({ status: "success", searchType: "MLA", query: "MLA1", items: [{ itemId: "MLA1", familyId: null, userProductId: null, title: publication.title, imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 4 }] });
    const onSelect = vi.fn().mockResolvedValue({ status: "success", selection: { type: "publication", publication } });
    renderWorkspace(onSearch, onSelect);
    await search(user, "MLA1");

    expect(onSelect).toHaveBeenCalledWith({ itemId: "MLA1" });
    expect(await screen.findByText("MLA1")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Publicación y promoción" })).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Buscar publicación" })).toHaveValue("MLA1");
    expect(screen.queryByText("Publicaciones de la familia")).not.toBeInTheDocument();
  });

  it("una búsqueda por MLAU abre sus MLA asociados", async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn().mockResolvedValue({
      status: "success",
      searchType: "MLAU",
      query: "MLAU123",
      items: [
        { itemId: "MLA1", familyId: "456", userProductId: "MLAU123", title: "Remera 1", imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 4 },
        { itemId: "MLA2", familyId: "456", userProductId: "MLAU123", title: "Remera 2", imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 2 },
      ],
    });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success",
      selection: { type: "family", familyId: "456", familyName: "Remeras", imageUrl: null, children: [child("MLA1", "active"), child("MLA2", "active")] },
    });
    renderWorkspace(onSearch, onSelect);

    await search(user, "MLAU123");

    expect(onSelect).toHaveBeenCalledWith({ familyId: "456", itemIds: ["MLA1", "MLA2"] });
    expect(await screen.findByText("Publicaciones de la familia")).toBeInTheDocument();
  });

  it("al elegir por título abre solamente el MLA seleccionado", async () => {
    const user = userEvent.setup();
    const matches = [
      { itemId: "MLA1", familyId: "456", userProductId: "MLAU1", title: "Remera feminismo negra", imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 4 },
      { itemId: "MLA2", familyId: "456", userProductId: "MLAU2", title: "Remera feminismo blanca", imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 2 },
    ];
    const onSearch = vi.fn().mockResolvedValue({ status: "success", searchType: "TITLE", query: "feminismo", items: matches });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success",
      selection: { type: "publication", publication: child("MLA2", "active") },
    });
    renderWorkspace(onSearch, onSelect);
    await search(user, "feminismo");

    await user.click(await screen.findByRole("button", { name: /Remera feminismo blanca/ }));

    expect(onSelect).toHaveBeenCalledWith({ itemId: "MLA2" });
    expect(screen.getByRole("main")).toHaveAttribute("data-layout", "results");
    expect(onSelect).not.toHaveBeenCalledWith(expect.objectContaining({ familyId: "456" }));
  });

  it("incluye Replicar en Tiendanube junto a las pestañas sin duplicarlo debajo", async () => {
    const user = userEvent.setup();
    const publication = { ...child("MLA1", "active"), familyId: null, model: "SHARED" as const };
    const onSearch = vi.fn().mockResolvedValue({
      status: "success", searchType: "MLA", query: "MLA1",
      items: [{ itemId: "MLA1", familyId: null, userProductId: null, title: publication.title, imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 4 }],
    });
    const onSelect = vi.fn().mockResolvedValue({
      status: "success", selection: { type: "publication", publication },
    });
    const replicateAction = vi.fn();
    const getStateAction = vi.fn().mockResolvedValue({
      status: "NOT_REPLICATED", sourceKey: "item:MLA1", tiendanubeProductId: null,
    });
    renderWorkspace(onSearch, onSelect, {
      getTiendanubeStateAction: getStateAction,
      replicateTiendanubeAction: replicateAction,
    });

    await search(user, "MLA1");
    const replicateButton = await screen.findByRole("button", { name: "Replicar en Tiendanube" });
    expect(screen.getAllByRole("button", { name: "Replicar en Tiendanube" })).toHaveLength(1);
    expect(replicateButton.closest(".ant-tabs-extra-content")).not.toBeNull();

    // El buscador, las pestañas y la acción Replicar comparten un único módulo.
    const module = screen.getByTestId("publication-search-and-tabs");
    const searchSection = screen.getByRole("region", { name: "Búsqueda de publicaciones y promociones" });
    expect(searchSection.parentElement).toBe(module);
    expect(screen.getByRole("tablist").closest(".ant-tabs")?.parentElement).toBe(module);
    expect(module).toContainElement(replicateButton);
    await user.click(replicateButton);
    expect(await screen.findByRole("dialog", { name: "Replicar en Tiendanube" })).toBeInTheDocument();
    expect(replicateAction).not.toHaveBeenCalled();
  });

  it("la tab Promoción no dispara consultas adicionales", async () => {
    const user = userEvent.setup();
    const publication = { ...child("MLA1", "active"), familyId: null, model: "SHARED" as const };
    const onSearch = vi.fn().mockResolvedValue({ status: "success", searchType: "MLA", query: "MLA1", items: [{ itemId: "MLA1", familyId: null, userProductId: null, title: publication.title, imageUrl: null, price: 1, currency: "ARS", status: "active", stock: 4 }] });
    const onSelect = vi.fn().mockResolvedValue({ status: "success", selection: { type: "publication", publication } });
    renderWorkspace(onSearch, onSelect);
    await search(user, "MLA1");
    await user.click(await screen.findByRole("tab", { name: "Promoción" }));

    const promotionModule = screen.getByTestId("promotion-content-module");
    expect(promotionModule).toContainElement(
      screen.getByText("Las promociones todavía no están disponibles en este workspace."),
    );
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(successfulSave).not.toHaveBeenCalled();
    expect(successfulStatus).not.toHaveBeenCalled();
  });
});

type WorkspaceProps = ComponentProps<typeof PublicationPromotionWorkspace>;

function renderWorkspace(
  onSearch: WorkspaceProps["onSearch"],
  onSelect: WorkspaceProps["onSelect"],
  additionalProps: Partial<WorkspaceProps> = {},
) {
  successfulSave.mockClear();
  successfulStatus.mockClear();
  successfulTitle.mockClear();
  return render(<PublicationPromotionWorkspace onSearch={onSearch} onSelect={onSelect} onSave={successfulSave} onStatusChange={successfulStatus} onTitleSave={successfulTitle} {...additionalProps} />);
}

async function search(user: ReturnType<typeof userEvent.setup>, term: string) {
  await user.type(screen.getByRole("searchbox", { name: "Buscar publicación" }), term);
  await user.click(screen.getByRole("button", { name: "Buscar" }));
}
