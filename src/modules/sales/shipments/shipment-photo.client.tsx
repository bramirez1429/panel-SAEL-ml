"use client";

import { Image as AntImage } from "antd";
import { useState } from "react";
import local from "./shipments-daily.module.css";

/** Abre la imagen real en la vista de Ant Design, con zoom y cierre accesible. */
export function ShipmentPhoto({ src, title }: { src: string | null; title: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const valid = Boolean(src?.startsWith("https://")) && failedSrc !== src;
  return (
    <div className={local.photoZoom}>
      {valid && src ? (
        <AntImage src={src} alt={title} width={66} height={76} preview={{ mask: "Ampliar" }}
          onError={() => setFailedSrc(src)} />
      ) : <span className={local.photoEmpty}>Sin imagen disponible</span>}
    </div>
  );
}
