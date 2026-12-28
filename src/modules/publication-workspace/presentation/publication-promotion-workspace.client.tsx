"use client";

import { ArrowRightOutlined, CheckOutlined, EditOutlined, LoadingOutlined, PictureOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Card, Divider, Image, Input, InputNumber, List, Modal, Progress, Space, Tabs, Typography, message, type InputRef } from "antd";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { parsePublicationSearch } from "@/shared/lib/publication-search";
import {
  applyPublicationVisualOrder,
  createPublicationVisualOrder,
  extendPublicationVisualOrder,
  groupPublicationsByVariant,
  type PublicationVisualOrder,
} from "@/shared/lib/publication-variant";
import type {
  TiendanubeCategory,
  TiendanubeReplicationState,
} from "@/modules/tiendanube/domain/tiendanube-replication.model";
import {
  TiendanubeReplicationCell,
  type GetTiendanubeReplicationStateAction,
  type ReplicatePublicationAction,
} from "@/modules/tiendanube/presentation/tiendanube-replication-cell.client";

import type {
  PublicationWorkspaceItem,
  PublicationWorkspaceLegacyVariation,
  PublicationWorkspaceSearchItem,
  PublicationWorkspaceSearchResult,
  PublicationWorkspaceSelection,
  PublicationWorkspaceSelectionRequest,
  PublicationWorkspaceSelectionResult,
} from "../domain/publication-workspace.model";
import { compareSizes } from "@/modules/publications/presentation/publication-variant-row";
import { generatePublicationSku } from "@/shared/lib/publication-sku";
import {
  EditableWorkspaceTitle,
  parseVariantPrice,
  PublicationWorkspaceEditor,
  type GetTiendanubeProductByMlAction,
  type WorkspaceSaveAction,
  type WorkspaceStatusAction,
  type WorkspaceTitleAction,
} from "./publication-workspace-editor.client";
import { PublicationWorkspacePromotions, withAccurateWorkspaceColor } from "./publication-workspace-promotions.client";
import { SkuLink } from "./sku-link.client";
import { VariantTable } from "./variant-table.client";
import { PublicationWorkspaceVariantGroup } from "./publication-workspace-variant-group.client";
import styles from "./publication-promotion-workspace.module.css";
import { withPublicationSearchTimeout } from "./publication-search-timeout";

type Props = Readonly<{
  onSearch(term: string): Promise<PublicationWorkspaceSearchResult>;
  onSelect(request: PublicationWorkspaceSelectionRequest): Promise<PublicationWorkspaceSelectionResult>;
  onSave: WorkspaceSaveAction;
  onStatusChange: WorkspaceStatusAction;
  onTitleSave: WorkspaceTitleAction;
  getTiendanubeStateAction?: GetTiendanubeReplicationStateAction;
  getTiendanubeProductByMlAction?: GetTiendanubeProductByMlAction;
  replicateTiendanubeAction?: ReplicatePublicationAction;
  tiendanubeCategories?: readonly TiendanubeCategory[];
}>;

type ViewState = "initial" | "searching" | "results" | "empty" | "error" | "selected";

export function PublicationPromotionWorkspace({
  getTiendanubeStateAction,
  getTiendanubeProductByMlAction,
  onSearch,
  onSelect,
  onSave,
  onStatusChange,
  onTitleSave,
  replicateTiendanubeAction,
  tiendanubeCategories = [],
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydratedSearchRef = useRef(false);
  const lookupVersion = useRef(0);
  const lookupActive = useRef(false);
  const selectionRequestRef = useRef<PublicationWorkspaceSelectionRequest | null>(null);
  const searchInputRef = useRef<InputRef>(null);
  const [skuOpen, setSkuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selection, setSelection] = useState<PublicationWorkspaceSelection | null>(null);
  const [visualOrder, setVisualOrder] = useState<PublicationVisualOrder>({});
  const [matches, setMatches] = useState<readonly PublicationWorkspaceSearchItem[]>([]);
  const [viewState, setViewState] = useState<ViewState>("initial");
  const [lookupError, setLookupError] = useState<string | undefined>();
  const criteria = parsePublicationSearch(query);
  const isLanding = viewState === "initial";

  useEffect(() => {
    function focusSearchOnShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }

    document.addEventListener("keydown", focusSearchOnShortcut);
    return () => document.removeEventListener("keydown", focusSearchOnShortcut);
  }, []);

  async function handleSearch(rawTerm: string) {
    const criteria = parsePublicationSearch(rawTerm);
    if (!criteria || lookupActive.current) return;

    setQuery(criteria.value);
    replaceSearchQuery(criteria.value);
    await executeSearch(criteria.value);
  }

  function replaceSearchQuery(value: string | null): void {
    const params = new URLSearchParams(searchParams.toString());

    if (value) {
      params.set("q", value);
    } else {
      params.delete("q");
    }

    const serializedParams = params.toString();
    router.replace(
      `/publicacion-promocion${serializedParams ? `?${serializedParams}` : ""}`,
      { scroll: false },
    );
  }

  async function executeSearch(rawTerm: string) {
    const criteria = parsePublicationSearch(rawTerm);
    if (!criteria || lookupActive.current) return;
    const version = ++lookupVersion.current;
    lookupActive.current = true;
    selectionRequestRef.current = null;

    setViewState("searching");
    setLookupError(undefined);
    setSelection(null);
    setMatches([]);

    try {
      const result = await withPublicationSearchTimeout(onSearch(criteria.value));
      if (version !== lookupVersion.current) return;
      if (result.status === "error") { setLookupError(result.message); setViewState("error"); return; }
      if (result.items.length === 0) {
        setViewState("empty");
        return;
      }
      if (result.searchType === "FAMILY" || result.searchType === "MLAU") {
        const familyId = result.searchType === "FAMILY"
          ? result.query
          : result.items[0]?.familyId;
        if (!familyId) return setViewState("empty");
        // Una búsqueda por familia puede devolver solo la primera página de MLA.
        const request = result.searchType === "FAMILY"
          ? { familyId }
          : { familyId, itemIds: result.items.map(({ itemId }) => itemId) };
        await loadSelection(request, version);
        return;
      }
      if (result.searchType === "TITLE" && result.items.length > 1) {
        setMatches(result.items);
        setViewState("results");
        return;
      }
      const [firstItem] = result.items;
      if (!firstItem) { setViewState("empty"); return; }
      await loadSelection({ itemId: firstItem.itemId }, version);
    } catch (error) {
      if (version !== lookupVersion.current) return;
      setLookupError(error instanceof Error && error.message.startsWith("La consulta está demorando") ? error.message : undefined);
      setViewState("error");
    } finally {
      if (version === lookupVersion.current) lookupActive.current = false;
    }
  }

  useEffect(() => {
    if (hydratedSearchRef.current) return;
    hydratedSearchRef.current = true;

    const urlQuery = searchParams.get("q")?.trim();
    if (!urlQuery) return;

    const criteria = parsePublicationSearch(urlQuery);
    if (!criteria) return;

    setQuery(criteria.value);
    void executeSearch(criteria.value);
    // La URL solo hidrata la búsqueda inicial; router.replace no debe repetirla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadSelection(request: PublicationWorkspaceSelectionRequest, searchVersion?: number) {
    if (searchVersion === undefined && lookupActive.current) return;
    const version = searchVersion ?? ++lookupVersion.current;
    lookupActive.current = true;
    selectionRequestRef.current = request;
    setLookupError(undefined);
    setViewState("searching");
    try {
      const result = await withPublicationSearchTimeout(onSelect(request));
      if (version !== lookupVersion.current) return;
      if (result.status === "error") { setLookupError(result.message); setViewState("error"); return; }
      setVisualOrder(createPublicationVisualOrder(selectionPublications(result.selection)));
      setSelection(result.selection);
      setMatches([]);
      setViewState("selected");
    } catch (error) {
      if (version !== lookupVersion.current) return;
      setLookupError(error instanceof Error && error.message.startsWith("La consulta está demorando") ? error.message : undefined);
      setViewState("error");
    } finally {
      if (version === lookupVersion.current) lookupActive.current = false;
    }
  }

  async function refreshCurrentSelection(): Promise<void> {
    const request = selectionRequestRef.current;
    if (!request) return;

    try {
      const result = await onSelect(request);
      if (result.status === "error") return;
      if (selectionRequestRef.current !== request) return;
      setVisualOrder((currentOrder) =>
        extendPublicationVisualOrder(currentOrder, selectionPublications(result.selection)),
      );
      setSelection(result.selection);
    } catch {
      // La operación ya fue confirmada; conservamos el estado optimista si falla el refresh.
    }
  }

  const handleTitleSave: WorkspaceTitleAction = async (input) => {
    const result = await onTitleSave(input);
    if (result.ok) {
      if (result.family) setSelection(result.family);
      await refreshCurrentSelection();
    }
    return result;
  };

  return (
    <main
      className={`${styles.page} ${isLanding ? styles.pageLanding : styles.pageWithResults}`}
      data-dashboard-full-width="true"
      data-layout={isLanding ? "landing" : "results"}
    >
      <div
        className={viewState === "selected" && selection ? styles.unifiedWorkspace : styles.searchOnlyContainer}
        data-testid="publication-search-and-tabs"
      >
      <section
        className={`${styles.searchSection} ${isLanding ? styles.searchSectionLanding : styles.searchSectionResults}`}
        aria-label="Búsqueda de publicaciones y promociones"
      >
        {isLanding ? <div className={styles.searchHeading}>
          <div className={styles.eyebrow}>
            <span className={styles.signalDot} aria-hidden="true" />
            <span>CENTRO DE GESTIÓN · MERCADO LIBRE</span>
            <span className={styles.eyebrowTag}>PUBLICACIONES + PROMOCIONES</span>
          </div>
          <Typography.Title className={styles.title} level={2}>Publicación y promoción</Typography.Title>
          <Typography.Paragraph className={styles.description}>
            Encontrá cualquier publicación y gestioná sus datos, variantes y promociones desde un solo lugar.
          </Typography.Paragraph>
        </div> : null}
        {!isLanding ? (
          <div className={styles.searchContext} aria-live="polite">
            {viewState === "searching" ? "Consultando publicación…" : criteria ? searchTypeLabel(criteria.type) : "Búsqueda de publicaciones"}
          </div>
        ) : null}
        <div className={styles.searchBox}>
          <Input
            ref={searchInputRef}
            className={styles.searchInput}
            allowClear
            aria-label="Buscar publicación"
            autoComplete="off"
            onChange={(event) => {
              const nextQuery = event.target.value;
              setQuery(nextQuery);

              if (!nextQuery) {
                ++lookupVersion.current;
                lookupActive.current = false;
                selectionRequestRef.current = null;
                setSelection(null);
                setMatches([]);
                setLookupError(undefined);
                setViewState("initial");
                replaceSearchQuery(null);
              }
            }}
            onPressEnter={() => {
              if (viewState !== "searching") void handleSearch(query);
            }}
            placeholder="Buscá una publicación por nombre o código…"
            size="large"
            suffix={
              <Button
                aria-label="Buscar"
                title="Buscar"
                className={styles.searchIconButton}
                icon={<SearchOutlined />}
                loading={viewState === "searching"}
                onClick={() => void handleSearch(query)}
                shape="circle"
                type="primary"
              />
            }
            type="search"
            value={query}
          />
        </div>
        {isLanding ? (
        <div className={styles.searchFooter}>
          <div className={styles.searchModes} aria-label="Tipos de búsqueda compatibles">
            <span className={styles.modesLabel}>BUSCÁ POR</span>
            <span className={styles.modeChip}>MLA</span>
            <span className={styles.modeChip}>MLAU</span>
            <span className={styles.modeChip}>Family ID</span>
            <span className={styles.modeChip}>Nombre</span>
          </div>
          <div className={styles.searchHints}>
            <Typography.Text className={styles.searchType}>
              {criteria ? searchTypeLabel(criteria.type) : "Ingresá un código o el nombre del producto"}
            </Typography.Text>
            <Button type="link" onClick={() => setSkuOpen(true)}>Vinculación SKU</Button>
            <span className={styles.keyboardShortcut}>Ctrl / ⌘ K</span>
          </div>
        </div>
        ) : null}
      </section>
      <Modal open={skuOpen} title="Vinculación SKU" footer={null} width="98vw" styles={{ body: { minWidth: 0 } }} onCancel={() => setSkuOpen(false)}>
        <SkuLink initialId={query} onSave={onSave} onChanged={refreshCurrentSelection} />
      </Modal>
      {viewState === "selected" && selection && (
        <WorkspaceTabs
          selection={selection}
          visualOrder={visualOrder}
          getTiendanubeStateAction={getTiendanubeStateAction}
          getTiendanubeProductByMlAction={getTiendanubeProductByMlAction}
          onChanged={refreshCurrentSelection}
          onSave={onSave}
          onStatusChange={onStatusChange}
          onTitleSave={handleTitleSave}
          replicateTiendanubeAction={replicateTiendanubeAction}
          tiendanubeCategories={tiendanubeCategories}
        />
      )}
      </div>

      {viewState === "initial" && <WorkspaceMessage state="initial">Buscá una publicación para comenzar.</WorkspaceMessage>}
      {viewState === "empty" && <WorkspaceMessage state="empty">No encontramos publicaciones.</WorkspaceMessage>}
      {viewState === "error" && <WorkspaceMessage state="error" errorDetail={lookupError}>No pudimos consultar la publicación.</WorkspaceMessage>}
      {viewState === "results" && <PublicationMatches items={matches} onSelect={(item) => loadSelection({ itemId: item.itemId })} />}

    </main>
  );
}

function searchTypeLabel(type: "FAMILY" | "MLA" | "MLAU" | "TITLE"): string {
  if (type === "FAMILY") return "Búsqueda por familia";
  if (type === "MLA") return "Búsqueda por MLA";
  if (type === "MLAU") return "Búsqueda por User Product";
  return "Búsqueda por nombre";
}

function WorkspaceMessage({
  children,
  state,
  errorDetail,
}: React.PropsWithChildren<{ state: "initial" | "empty" | "error"; errorDetail?: string }>) {
  return (
    <section className={styles.statePanel} aria-live="polite">
      <span className={styles.stateIcon} aria-hidden="true">
        <SearchOutlined />
      </span>
      <Typography.Text className={styles.emptyState}>{children}</Typography.Text>
      {state === "initial" ? (
        <Typography.Text className={styles.stateHelp}>
          Usá el buscador superior para encontrar publicaciones por nombre, MLA, MLAU o Family ID.
        </Typography.Text>
      ) : null}
      {state === "empty" ? (
        <Typography.Text className={styles.stateHelp}>
          Probá con otro identificador o una parte del título.
        </Typography.Text>
      ) : null}
      {state === "error" ? (
        <Typography.Text className={styles.stateHelp}>
          {errorDetail ?? "No se pudo completar la consulta. Volvé a intentar."}
        </Typography.Text>
      ) : null}
    </section>
  );
}

function PublicationMatches({ items, onSelect }: Readonly<{
  items: readonly PublicationWorkspaceSearchItem[];
  onSelect(item: PublicationWorkspaceSearchItem): void;
}>) {
  return (
    <section className={styles.matchesSection} aria-label="Coincidencias de publicaciones">
      <div className={styles.matchesHeading}>
        <Typography.Title level={4}>Resultados de publicaciones</Typography.Title>
        <Typography.Text type="secondary">{items.length} coincidencias encontradas</Typography.Text>
      </div>
      <List
        dataSource={[...items]}
        grid={{ gutter: 12, xs: 1, sm: 1, lg: 1 }}
        renderItem={(item) => (
          <List.Item>
            <Button className={styles.matchButton} onClick={() => onSelect(item)} type="text">
              <span className={styles.matchImage} aria-hidden="true">
                {item.imageUrl ? <Image src={item.imageUrl} alt="" preview={false} /> : <PictureOutlined />}
              </span>
              <span className={styles.matchDetails}>
                <span className={styles.matchTitle}>{item.title}</span>
                <span className={styles.matchId}>{item.itemId}</span>
                {item.familyId && <span className={styles.matchFamily}>Family ID: {item.familyId}</span>}
              </span>
              <span className={styles.matchArrow} aria-hidden="true"><ArrowRightOutlined /></span>
            </Button>
          </List.Item>
        )}
      />
    </section>
  );
}

function WorkspaceTabs({
  selection,
  visualOrder,
  getTiendanubeStateAction,
  getTiendanubeProductByMlAction,
  onChanged,
  onSave,
  onStatusChange,
  onTitleSave,
  replicateTiendanubeAction,
  tiendanubeCategories,
}: Readonly<{
  selection: PublicationWorkspaceSelection;
  visualOrder: PublicationVisualOrder;
  getTiendanubeStateAction?: GetTiendanubeReplicationStateAction;
  getTiendanubeProductByMlAction?: GetTiendanubeProductByMlAction;
  onChanged: () => Promise<void>;
  onSave: WorkspaceSaveAction;
  onStatusChange: WorkspaceStatusAction;
  onTitleSave: WorkspaceTitleAction;
  replicateTiendanubeAction?: ReplicatePublicationAction;
  tiendanubeCategories: readonly TiendanubeCategory[];
}>) {
  const [activeTab, setActiveTab] = useState("publication");
  const [promotionOpened, setPromotionOpened] = useState(false);
  const sourceKey = tiendanubeSourceKey(selection);
  const initialState: TiendanubeReplicationState = {
    sourceKey,
    status: "UNKNOWN",
    tiendanubeProductId: null,
  };

  function changeTab(key: string): void {
    setActiveTab(key);
    if (key === "promotion") setPromotionOpened(true);
  }

  return (
    <Tabs
      className={styles.workspaceTabs}
      activeKey={activeTab}
      onChange={changeTab}
      tabBarExtraContent={
        replicateTiendanubeAction && getTiendanubeStateAction
          ? {
              right: (
                <div className={styles.replicateToolbar}>
                  <TiendanubeReplicationCell
                    key={sourceKey}
                    action={replicateTiendanubeAction}
                    categories={tiendanubeCategories}
                    getStateAction={getTiendanubeStateAction}
                    initialState={initialState}
                    sourceKey={sourceKey}
                    prominent
                  />
                </div>
              ),
            }
          : undefined
      }
      items={[
        {
          key: "publication",
          label: "Publicación",
          children: (
            <section className={styles.workspaceContentCard} data-testid="publication-content-module">
              <PublicationTab
                selection={selection}
                visualOrder={visualOrder}
                getTiendanubeProductByMlAction={getTiendanubeProductByMlAction}
                onChanged={onChanged}
                onSave={onSave}
                onStatusChange={onStatusChange}
                onTitleSave={onTitleSave}
              />
            </section>
          ),
        },
        {
          key: "promotion",
          label: "Promoción",
          children: promotionOpened
            ? (
                <section className={styles.workspaceContentCard} data-testid="promotion-content-module">
                  <PublicationWorkspacePromotions selection={selection} visualOrder={visualOrder} onChanged={onChanged} />
                </section>
              )
            : null,
        },
        {
          key: "sku",
          label: "Vinculación SKU",
          children: (
            <SkuLink
              initialId={selection.type === "family" ? selection.familyId : selection.publication.itemId}
              onSave={onSave}
              onChanged={onChanged}
            />
          ),
        },
      ]}
    />
  );
}

function PublicationTab({
  selection,
  visualOrder,
  getTiendanubeProductByMlAction,
  onChanged,
  onSave,
  onStatusChange,
  onTitleSave,
}: Readonly<{
  selection: PublicationWorkspaceSelection;
  visualOrder: PublicationVisualOrder;
  getTiendanubeProductByMlAction?: GetTiendanubeProductByMlAction;
  onChanged: () => Promise<void>;
  onSave: WorkspaceSaveAction;
  onStatusChange: WorkspaceStatusAction;
  onTitleSave: WorkspaceTitleAction;
}>) {
  return (
    <>
      {selection.type === "family" ? (
        <FamilyWorkspace key={selection.familyId} family={selection} visualOrder={visualOrder} onChanged={onChanged} onSave={onSave} onStatusChange={onStatusChange} onTitleSave={onTitleSave} getTiendanubeProductByMlAction={getTiendanubeProductByMlAction} />
      ) : (
        <div className={styles.publicationSelection}>
          <PublicationWorkspaceEditor
            publication={selection.publication}
            onChanged={onChanged}
            onSave={onSave}
            onStatusChange={onStatusChange}
            onTitleSave={onTitleSave}
            getTiendanubeProductByMlAction={getTiendanubeProductByMlAction}
            showFamilyId
            titleTarget={selection.publication.model === "SHARED" ? { type: "publication", itemId: selection.publication.itemId } : undefined}
          />
          {selection.publication.model === "SHARED" && (selection.publication.legacyVariations?.length ?? 0) > 0 ? (
            <LegacyVariations
              publication={selection.publication}
              onChanged={onChanged}
              onSave={onSave}
            />
          ) : null}
        </div>
      )}
    </>
  );
}

function LegacyVariations({ publication, onChanged, onSave }: Readonly<{
  publication: PublicationWorkspaceItem;
  onChanged: () => Promise<void>;
  onSave: WorkspaceSaveAction;
}>) {
  const groups = new Map<string, typeof variations>();
  const variations = [...(publication.legacyVariations ?? [])];
  for (const variation of variations) {
    const color = variation.color?.trim() || "Sin color";
    const group = groups.get(color) ?? [];
    group.push(variation);
    groups.set(color, group);
  }
  const orderedGroups = [...groups.entries()].sort(([left], [right]) => left.localeCompare(right, "es", { sensitivity: "base" }));

  return (
    <section className={styles.legacyVariations}>
      <Typography.Title level={4}>Variantes de la publicación</Typography.Title>
      <Typography.Text type="secondary">
        Mercado Libre usa un único precio para todos los talles y colores de esta publicación clásica.
      </Typography.Text>
      {orderedGroups.map(([color, colorVariations]) => {
        const orderedVariations = [...colorVariations].sort((left, right) => compareSizes(left.size, right.size));
        return (
          <div key={color} className={styles.legacyVariationGroup}>
            <Divider className={styles.legacyVariationDivider} titlePlacement="start">{color}</Divider>
            <div className={styles.legacyVariationList}>
              {orderedVariations.map((variation) => (
                <LegacyVariationEditor
                  key={variation.variationId}
                  publicationId={publication.itemId}
                  publicationTitle={publication.title}
                  variation={variation}
                  onChanged={onChanged}
                  onSave={onSave}
                />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function LegacyVariationEditor({ publicationId, publicationTitle, variation, onChanged, onSave }: Readonly<{
  publicationId: string;
  publicationTitle: string;
  variation: PublicationWorkspaceLegacyVariation;
  onChanged: () => Promise<void>;
  onSave: WorkspaceSaveAction;
}>) {
  const [messageApi, contextHolder] = message.useMessage();
  const [sku, setSku] = useState(variation.sku ?? "");
  const [stock, setStock] = useState<number | null>(variation.stock);
  const [savedSku, setSavedSku] = useState(variation.sku ?? "");
  const [savedStock, setSavedStock] = useState(variation.stock);
  const [saving, setSaving] = useState<"sku" | "stock" | null>(null);
  const [skuSaved, setSkuSaved] = useState(false);
  const confirmedSkuRef = useRef<string | null>(null);
  const target = { type: "legacy" as const, itemId: publicationId, variationId: variation.variationId };

  useEffect(() => {
    if (saving === "sku") return;
    const confirmedSku = variation.sku ?? "";
    if (confirmedSkuRef.current !== null) {
      if (confirmedSku !== confirmedSkuRef.current) return;
      confirmedSkuRef.current = null;
    }
    setSku(confirmedSku);
    setSavedSku(confirmedSku);
  }, [variation.sku, saving]);

  useEffect(() => {
    if (saving === "stock") return;
    setStock(variation.stock);
    setSavedStock(variation.stock);
  }, [variation.stock, saving]);

  async function saveStock() {
    const nextStock = stock;
    if (saving || nextStock === savedStock) return;
    if (nextStock === null || !Number.isInteger(nextStock) || nextStock < 0) {
      setStock(savedStock);
      messageApi.error("El stock debe ser un entero mayor o igual a cero.");
      return;
    }
    setSaving("stock");
    try {
      const result = await onSave({
        publicationId,
        target,
        current: { sku: savedSku || null, stock: savedStock, price: variation.price },
        draft: { sku: savedSku || null, stock: nextStock, price: variation.price },
      });
      if (!result.ok || result.confirmed.stock !== nextStock) {
        setStock(savedStock);
        messageApi.error(result.ok ? "No se pudo confirmar el nuevo stock." : result.message);
        return;
      }
      setSavedStock(nextStock);
      await onChanged();
    } catch {
      setStock(savedStock);
      messageApi.error("No se pudo actualizar el stock.");
    } finally {
      setSaving(null);
    }
  }

  async function saveSku() {
    const nextSku = sku.trim();
    if (saving || nextSku === savedSku) return;
    if (!nextSku) {
      setSku(savedSku);
      messageApi.error("El SKU no puede quedar vacío.");
      return;
    }
    setSaving("sku");
    setSkuSaved(false);
    try {
      const result = await onSave({
        publicationId,
        target,
        current: { sku: savedSku || null, stock: savedStock, price: variation.price },
        draft: { sku: nextSku, stock: savedStock, price: variation.price },
      });
      if (!result.ok || result.confirmed.sku !== nextSku) {
        setSku(savedSku);
        messageApi.error(result.ok ? "No se pudo confirmar el nuevo SKU." : result.message);
        return;
      }
      setSku(nextSku);
      setSavedSku(nextSku);
      confirmedSkuRef.current = nextSku;
      setSkuSaved(true);
      window.setTimeout(() => setSkuSaved(false), 1400);
      await onChanged();
    } catch {
      setSku(savedSku);
      messageApi.error("No se pudo actualizar el SKU.");
    } finally {
      setSaving(null);
    }
  }

  function generateSku() {
    const nextSku = generatePublicationSku({
      title: publicationTitle,
      attributes: variation.attributes,
      size: variation.size,
    });
    if (nextSku) {
      setSku(nextSku);
      setSkuSaved(false);
    }
    else messageApi.warning("No pudimos generar un SKU con esta variante.");
  }

  return (
    <Card className={styles.legacyVariationCard} size="small">
      {contextHolder}
      {variation.imageUrl ? <Image alt={`Variación ${variation.variationId}`} className={styles.legacyVariationImage} preview={{ src: variation.imageUrl }} src={variation.imageUrl} /> : <span className={styles.legacyVariationImagePlaceholder}>—</span>}
      <div className={styles.legacyVariationDetails}>
        <LegacyVariationDetail label="Talle" value={variation.size ?? "No informado"} />
        <LegacyVariationDetail label="Vendidos" value={variation.sold === null ? "No informado" : String(variation.sold)} />
        <LegacyVariationDetail label="Variation ID" value={String(variation.variationId)} />
      </div>
      <label className={styles.legacyVariationField}>
        <span>Stock</span>
        <InputNumber
          aria-label={`Stock de variación ${variation.variationId}`}
          disabled={saving === "stock"}
          min={0}
          precision={0}
          value={stock}
          onBlur={() => void saveStock()}
          onChange={setStock}
        />
      </label>
      <label className={styles.legacyVariationField}>
        <span>SKU</span>
        <Input
          aria-label={`SKU de variación ${variation.variationId}`}
          disabled={saving === "sku"}
          value={sku}
          onBlur={() => void saveSku()}
          onChange={(event) => { setSku(event.target.value); setSkuSaved(false); }}
        />
        <Button disabled={saving === "sku"} onClick={generateSku} onMouseDown={(event) => event.preventDefault()} size="small">Generar SKU</Button>
        {saving === "sku" ? <Typography.Text type="secondary"><LoadingOutlined spin /> Guardando...</Typography.Text> : skuSaved ? <CheckOutlined className={styles.savedIndicator} /> : null}
      </label>
    </Card>
  );
}

function LegacyVariationDetail({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <span className={styles.commercialDetail}>
      <Typography.Text type="secondary">{label}</Typography.Text>
      <Typography.Text strong>{value}</Typography.Text>
    </span>
  );
}

function tiendanubeSourceKey(selection: PublicationWorkspaceSelection): string {
  if (selection.type === "family") return `family:${selection.familyId}`;
  return selection.publication.familyId
    ? `family:${selection.publication.familyId}`
    : `item:${selection.publication.itemId}`;
}

function FamilyWorkspace({ family, visualOrder, onChanged, onSave, onStatusChange, onTitleSave, getTiendanubeProductByMlAction }: Readonly<{
  family: Extract<PublicationWorkspaceSelection, { type: "family" }>;
  visualOrder: PublicationVisualOrder;
  onChanged: () => Promise<void>;
  onSave: WorkspaceSaveAction;
  onStatusChange: WorkspaceStatusAction;
  onTitleSave: WorkspaceTitleAction;
  getTiendanubeProductByMlAction?: GetTiendanubeProductByMlAction;
}>) {
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const [variantKey, setVariantKey] = useState<string | null>(null);
  const [variantDraft, setVariantDraft] = useState("");
  const [globalPrice, setGlobalPrice] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ completed: number; total: number; failures: string[] } | null>(null);
  const [applying, setApplying] = useState(false);
  const [editingGlobalPrice, setEditingGlobalPrice] = useState(false);
  const globalPriceActionRef = useRef(false);
  const draftGlobalPriceRef = useRef<number | null>(null);
  const [messageApi, contextHolder] = message.useMessage();
  const totalSold = family.children.reduce((total, child) => total + child.sold, 0);
  // Keep the same color grouping as the Promoción tab without changing
  // the original publication attributes used by the editors.
  const originalItems = new Map(family.children.map((child) => [child.itemId, child]));
  const variantGroups = applyPublicationVisualOrder(
    groupPublicationsByVariant(family.children.map(withAccurateWorkspaceColor)),
    visualOrder,
  ).map((group) => ({
    ...group,
    publications: group.publications.map((child) => originalItems.get(child.itemId) ?? child),
  }));
  const { value: currentGlobalPrice, label: globalPriceLabel } = priceSummary(family.children);
  const selectedVariant = variantGroups.find((group) => group.key === variantKey);
  const tableOpen = variantGroups.some(group => group.key === editingGroup);
  const globalApplying = applying && !selectedVariant;
  const variantPrice = parseVariantPrice(variantDraft);
  const variantChanges = selectedVariant && variantPrice !== null
    ? selectedVariant.publications.filter((child) => (child.standardPrice ?? child.price) !== variantPrice)
    : [];

  function beginGlobalPriceEdit() {
    if (applying || selectedVariant) return;
    setGlobalPrice(currentGlobalPrice);
    draftGlobalPriceRef.current = currentGlobalPrice;
    setEditingGlobalPrice(true);
  }

  async function saveGlobalPrice() {
    if (globalPriceActionRef.current || globalApplying) return;
    globalPriceActionRef.current = true;
    const nextPrice = draftGlobalPriceRef.current;
    if (nextPrice !== null && nextPrice === currentGlobalPrice) {
      setEditingGlobalPrice(false);
      globalPriceActionRef.current = false;
      return;
    }
    if (nextPrice === null || !Number.isFinite(nextPrice) || nextPrice <= 0) {
      messageApi.error("El precio debe ser mayor a cero.");
      setGlobalPrice(currentGlobalPrice);
      draftGlobalPriceRef.current = currentGlobalPrice;
      setEditingGlobalPrice(false);
      globalPriceActionRef.current = false;
      return;
    }
    setGlobalPrice(nextPrice);
    const changes = family.children.filter((child) => (child.standardPrice ?? child.price) !== nextPrice);
    await applyPrice(changes, nextPrice);
    globalPriceActionRef.current = false;
  }

  async function saveVariantPrice() {
    if (!selectedVariant || variantPrice === null || !variantChanges.length || applying) return;
    await applyPrice(variantChanges, variantPrice);
  }

  return (
    <section className={styles.familyWorkspace}>
      {contextHolder}
      <Typography.Title level={4} className={styles.familySectionTitle}>
        Publicaciones de la familia
      </Typography.Title>
      <Card className={styles.familySummaryCard}>
        <div className={styles.familyHeader}>
          <div>
            <Typography.Text strong>Family ID: {family.familyId}</Typography.Text>
            <div className={styles.familyTitle}>
              <EditableWorkspaceTitle initialTitle={family.familyName ?? `Familia ${family.familyId}`} onSave={onTitleSave} target={{ type: "family", familyId: family.familyId }} />
            </div>
            <div><Typography.Text strong>Total vendidos: {totalSold}</Typography.Text></div>
            <div><Typography.Text type="secondary">Modalidades: </Typography.Text><Typography.Text>{[...new Set(family.children.map((child) => listingTypeLabel(child.listingTypeId)))].join(" · ")}</Typography.Text></div>
            <div>
              <Typography.Text strong>Precio global actual: </Typography.Text>
              {editingGlobalPrice ? (
                <Space size={4}>
                  <InputNumber autoFocus disabled={globalApplying} min={0.01} value={globalPrice} onBlur={() => void saveGlobalPrice()} onChange={(value) => { draftGlobalPriceRef.current = value; setGlobalPrice(value); }} onPressEnter={(event) => event.currentTarget.blur()} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); globalPriceActionRef.current = true; setGlobalPrice(currentGlobalPrice); draftGlobalPriceRef.current = currentGlobalPrice; setEditingGlobalPrice(false); window.setTimeout(() => { globalPriceActionRef.current = false; }, 0); } }} />
                  {globalApplying ? <LoadingOutlined aria-label="Guardando precio global" spin /> : null}
                </Space>
              ) : (
                <Space size={4}>
                  <Typography.Text>{globalPriceLabel}</Typography.Text>
                  {globalApplying ? <LoadingOutlined aria-label="Guardando precio global" spin /> : <Button aria-label="Editar precio global" disabled={globalApplying || tableOpen} icon={<EditOutlined />} onClick={beginGlobalPriceEdit} size="small" type="text" />}
                </Space>
              )}
            </div>
          </div>
        </div>
      </Card>
      {selectedVariant ? (
        <Modal
          title={`Precio de la variante · ${selectedVariant.label}`}
          open
          closable={!applying}
          maskClosable={!applying}
          onCancel={() => { if (!applying) setVariantKey(null); }}
          cancelButtonProps={{ disabled: applying }}
          cancelText="Cancelar"
          okText="Guardar precio"
          okButtonProps={{ disabled: !variantChanges.length }}
          confirmLoading={applying}
          onOk={saveVariantPrice}
        >
          <Typography.Paragraph>
            {selectedVariant.publications.length === 1
              ? `Solo se modificará la publicación ${selectedVariant.publications[0]?.itemId}.`
              : `Este precio se aplicará a las ${selectedVariant.publications.length} publicaciones de esta variante. Para cambiar un solo talle, desplegá la variante y editá su precio ML.`}
          </Typography.Paragraph>
          <label className={styles.editorField}>
            <span>Precio base en Mercado Libre</span>
            <Input
              aria-label={`Nuevo precio de ${selectedVariant.label}`}
              autoFocus
              prefix="$"
              placeholder="Ej. 32.999,90"
              inputMode="decimal"
              disabled={applying}
              value={variantDraft}
              status={variantDraft && variantPrice === null ? "error" : undefined}
              onFocus={(event) => event.target.select()}
              onChange={(event) => { setProgress(null); setVariantDraft(event.target.value); }}
              onPressEnter={() => void saveVariantPrice()}
            />
            {variantDraft && variantPrice === null ? (
              <Typography.Text type="danger">Ingresá un precio mayor a cero con hasta dos decimales.</Typography.Text>
            ) : null}
            {variantPrice !== null && !progress ? (
              <Typography.Text type="secondary">
                {variantChanges.length
                  ? `Nuevo precio · ${formatGlobalPrice(variantPrice, selectedVariant.publications[0]?.currency)}`
                  : "Esta variante ya tiene ese precio."}
              </Typography.Text>
            ) : null}
          </label>
          {progress ? (
            <div role="status">
              <Progress percent={Math.round(progress.completed / progress.total * 100)} status={progress.failures.length ? "exception" : undefined} />
              {progress.failures.length ? (
                <Typography.Text type="danger">Sin confirmar en Mercado Libre · {progress.failures.join(", ")}</Typography.Text>
              ) : null}
            </div>
          ) : null}
        </Modal>
      ) : null}
      {variantGroups.map((group) => {
        const summary = priceSummary(group.publications);
        const representative = group.publications.find(
          (child) => child.imageUrl || child.thumbnailUrl,
        );
        const imageUrl = representative?.imageUrl ??
          representative?.thumbnailUrl ?? family.imageUrl;

        return (
          <PublicationWorkspaceVariantGroup
            key={group.key}
            label={group.label}
            imageUrl={imageUrl}
            count={group.publications.length}
            priceAction={
              <Button
                className={styles.variantPrice}
                aria-label={`Editar precio de la variante ${group.label}`}
                disabled={applying || editingGlobalPrice || tableOpen}
                onClick={() => {
                  setProgress(null);
                  setVariantKey(group.key);
                  setVariantDraft(summary.value?.toLocaleString("es-AR", { useGrouping: false }) ?? "");
                }}
              >
                Precio ML · {summary.label} <EditOutlined />
              </Button>
            }
          >
            <VariantTable
              familyId={family.familyId}
              items={group.publications}
              disabled={applying || editingGlobalPrice || !!selectedVariant || (tableOpen && editingGroup !== group.key)}
              editing={editingGroup === group.key}
              setEditing={open => setEditingGroup(open ? group.key : null)}
              onSave={onSave}
              onStatusChange={onStatusChange}
              onChanged={onChanged}
              lookup={getTiendanubeProductByMlAction}
            />
          </PublicationWorkspaceVariantGroup>
        );
      })}
    </section>
  );

  async function applyPrice(publications: readonly PublicationWorkspaceItem[], nextPrice: number) {
    if (applying || !publications.length) return;
    const total = publications.length;
    setApplying(true);
    setProgress({ completed: 0, total, failures: [] });
    const failures: string[] = [];
    for (const [index, child] of publications.entries()) {
      try {
        const current = { sku: child.sku, stock: child.stock, price: child.standardPrice ?? child.price };
        const result = await onSave({
          publicationId: child.itemId,
          target: { type: "family", familyId: family.familyId, itemId: child.itemId },
          current,
          draft: { ...current, price: nextPrice },
        });
        if (!result.ok || result.confirmed.price !== nextPrice) failures.push(child.itemId);
      } catch { failures.push(child.itemId); }
      setProgress({ completed: index + 1, total, failures: [...failures] });
    }
    await onChanged();
    setApplying(false);
    if (failures.length) {
      if (!selectedVariant) {
        setGlobalPrice(currentGlobalPrice);
        draftGlobalPriceRef.current = currentGlobalPrice;
      }
      messageApi.error(`${total - failures.length} de ${total} precios confirmados.`);
      return;
    }
    setVariantKey(null);
    setEditingGlobalPrice(false);
    messageApi.success(total === 1 ? "Precio actualizado." : `${total} precios actualizados.`);
  }
}

function priceSummary(publications: readonly PublicationWorkspaceItem[]) {
  const prices = publications.map((item) => item.standardPrice ?? item.price);
  const amounts = prices.filter((price): price is number => price !== null && Number.isFinite(price));
  if (!amounts.length) return { value: null, label: "Sin información" };
  const min = Math.min(...amounts);
  const max = Math.max(...amounts);
  const currency = publications[0]?.currency;
  return {
    value: amounts.length === prices.length && min === max ? min : null,
    label: min === max ? formatGlobalPrice(min, currency) : `${formatGlobalPrice(min, currency)} – ${formatGlobalPrice(max, currency)}`,
  };
}

function formatGlobalPrice(value: number, currency: string | null | undefined): string {
  try {
    return new Intl.NumberFormat("es-AR", { style: "currency", currency: currency ?? "ARS", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `$ ${value.toLocaleString("es-AR")}`;
  }
}

function listingTypeLabel(value: string | null): string {
  if (!value) return "Sin modalidad";
  if (value === "gold_pro") return "Premium";
  if (value === "gold_special") return "Clásica";
  return value;
}

function selectionPublications(
  selection: PublicationWorkspaceSelection,
): readonly PublicationWorkspaceItem[] {
  return selection.type === "family"
    ? [...selection.children]
    : [selection.publication];
}
