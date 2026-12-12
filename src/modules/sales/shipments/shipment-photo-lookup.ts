// Comparte consultas simultáneas de una misma variante y limita la presión sobre ML.
const inflight = new Map<string, Promise<string[]>>();
const waiting: Array<() => void> = [];
let active = 0;

/** Reserva un turno dentro del límite de cuatro consultas concurrentes. */
async function acquire() {
  if (active < 4) { active++; return; }
  await new Promise<void>(resolve => waiting.push(resolve));
}

/** Libera el turno o lo transfiere a la siguiente consulta. */
function release() {
  const next = waiting.shift();
  if (next) next();
  else active--;
}

/** Consulta las URLs de respaldo y reintenta una vez ante un fallo temporal. */
async function requestImages(query: string): Promise<string[]> {
  await acquire();
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch("/api/sales/shipments/image?" + query, { cache: "no-store" });
        if (response.redirected || (response.status >= 400 && response.status < 500 && response.status !== 429)) return [];
        if (!response.ok) throw new Error("Consulta temporalmente no disponible");
        const data: unknown = await response.json();
        if (typeof data !== "object" || data === null || !("images" in data) || !Array.isArray(data.images)) return [];
        return [...new Set(data.images.filter((url): url is string => typeof url === "string" && url.startsWith("https://")))];
      } catch {
        if (attempt === 1) return [];
      }
    }
    return [];
  } finally { release(); }
}

/** Evita solicitudes duplicadas cuando varias tarjetas muestran el mismo producto. */
export function lookupShipmentPhotos(itemId: string, variationId: string | null): Promise<string[]> {
  const query = new URLSearchParams({ itemId });
  if (variationId) query.set("variationId", variationId);
  const key = query.toString();
  const existing = inflight.get(key);
  if (existing) return existing;
  const request = requestImages(key).finally(() => inflight.delete(key));
  inflight.set(key, request);
  return request;
}
