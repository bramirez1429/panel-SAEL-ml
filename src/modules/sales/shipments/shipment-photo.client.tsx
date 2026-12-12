"use client";

import { Image as AntImage } from "antd";
import { useEffect, useState } from "react";
import { lookupShipmentPhotos } from "./shipment-photo-lookup";
import local from "./shipments-daily.module.css";

type Props = { src: string | null; title: string; itemId: string | null; variationId: string | null };

/** Carga una foto a la vez, prueba alternativas y conserva el zoom de Ant Design. */
export function ShipmentPhoto({ src, title, itemId, variationId }: Props) {
  const [candidates, setCandidates] = useState<string[]>(() => src && (src.startsWith("https://") || src === "/shipments-demo.svg") ? [src] : []);
  const [index, setIndex] = useState(0);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [lookupDone, setLookupDone] = useState(false);
  const current = candidates[index];
  const canLookup = Boolean(itemId && /^MLA\d{1,20}$/.test(itemId));
  const searching = !current && !lookupDone && canLookup;
  const loading = searching || Boolean(current && loadedSrc !== current);

  // Recupera alternativas solo cuando falta la foto o han fallado las URLs disponibles.
  useEffect(() => {
    if (!searching || !itemId) return;
    let cancelled = false;
    void lookupShipmentPhotos(itemId, variationId).then(images => {
      if (cancelled) return;
      setCandidates(images.filter(url => url !== src));
      setIndex(0);
      setLookupDone(true);
    });
    return () => { cancelled = true; };
  }, [searching, itemId, variationId, src]);

  /** Permite repetir la búsqueda sin actualizar el pedido ni toda la pantalla. */
  function retry() {
    setCandidates([]);
    setIndex(0);
    setLoadedSrc(null);
    setLookupDone(false);
  }

  return (
    <div className={local.photoZoom} aria-busy={loading}>
      {current ? (
        <AntImage key={current} src={current} alt={title} width={66} height={76}
          preview={loadedSrc === current ? { mask: "Ampliar" } : false}
          onLoad={() => setLoadedSrc(current)}
          onError={() => setIndex(value => value === index ? value + 1 : value)} />
      ) : !searching ? (
        <span className={local.photoEmpty}>Sin foto
          {canLookup ? <button type="button" className={local.photoRetry} onClick={retry}>Reintentar</button> : null}
        </span>
      ) : null}
      {loading ? <span className={local.photoSkeleton} role="status" aria-label="Cargando fotografía" /> : null}
    </div>
  );
}
