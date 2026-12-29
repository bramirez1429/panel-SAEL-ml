export type TiendanubeReplicationStatus =
  | "UNKNOWN"
  | "NOT_REPLICATED"
  | "PENDING"
  | "FAILED"
  | "COMPLETED";

export type TiendanubeReplicationAction = "created" | "updated";
export type ReplicationOptions = Readonly<{ title?: string; priceMode: "KEEP_SOURCE" | "OVERRIDE"; price?: number; promotionalPrice?: number; tagMode: "KEEP_SOURCE" | "OVERRIDE"; tags?: readonly string[]; categoryId: number;
  categoryIds?: number[];
  seoTitle?: string;
  seoDescription?: string;
  copyImages?: boolean;
  copyDescription?: boolean;
  copySku?: boolean;
  copyStock?: boolean;
  publish?: boolean;
}>;
export type TiendanubeCategory = Readonly<{ id: number; name: string; parentId: number | null }>;

export type TiendanubeProductByMl = Readonly<{
  linked: boolean;
  price: number | null;
  stock: number | null;
  promotionalPrice: number | null;
}>;

export type TiendanubeReplicationState = Readonly<{
  sourceKey: string;
  status: TiendanubeReplicationStatus;
  tiendanubeProductId: string | null;
}>;
