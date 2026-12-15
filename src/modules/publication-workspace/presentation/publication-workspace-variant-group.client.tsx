"use client";

import { Button, Image, Space, Typography } from "antd";
import { useId, useState, type ReactNode } from "react";
import styles from "./publication-promotion-workspace.module.css";

type Props = Readonly<{
  label: string;
  count: number;
  imageUrl: string | null;
  priceAction?: ReactNode;
  children: ReactNode;
}>;

/**
 * Only mounts publication editors on the first expansion. Afterwards they
 * remain mounted but hidden, preserving in-progress edits and avoiding
 * repeated Tiendanube lookups when the group is closed and reopened.
 */
export function PublicationWorkspaceVariantGroup({
  label,
  count,
  imageUrl,
  priceAction,
  children,
}: Props) {
  const [expanded, setExpanded] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const contentId = useId();

  function toggle() {
    if (!expanded) setHasOpened(true);
    setExpanded((current) => !current);
  }

  return (
    <section aria-label={`Publicaciones de ${label}`} style={{ width: "100%" }}>
      <div className={styles.variantHeader}>
        <Button
          className={styles.variantToggle}
          type="text"
          aria-expanded={expanded}
          aria-controls={hasOpened ? contentId : undefined}
          aria-label={`${expanded ? "Cerrar" : "Abrir"} ${label}`}
          onClick={toggle}
        >
          <span aria-hidden="true">{expanded ? "▾" : "▸"}</span>
          {imageUrl ? (
            <Image
              alt={`Imagen de ${label}`}
              src={imageUrl}
              preview={false}
              width={48}
              height={48}
              style={{ borderRadius: 6, objectFit: "cover" }}
            />
          ) : null}
          <Space orientation="vertical" size={0}>
            <strong>{label}</strong>
            <Typography.Text type="secondary">
              {count} {count === 1 ? "publicación" : "publicaciones"}
            </Typography.Text>
          </Space>
        </Button>
        {priceAction}
      </div>
      {hasOpened ? (
        <div
          id={contentId}
          style={{ display: expanded ? "block" : "none", marginTop: 8 }}
        >
          {children}
        </div>
      ) : null}
    </section>
  );
}
