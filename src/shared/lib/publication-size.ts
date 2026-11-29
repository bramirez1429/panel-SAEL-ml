const PUBLICATION_SIZE_PATTERN = /(^|\s)(4XL|3XL|2XL|XXXL|XXL|XL|XS|S|M|L|14|12|10|8|6)(?=\s|$)/iu;

const PUBLICATION_SIZE_ORDER = new Map<string, number>([
  ["XS", 0],
  ["S", 10],
  ["M", 20],
  ["L", 30],
  ["XL", 40],
  ["2XL", 50],
  ["XXL", 50],
  ["3XL", 60],
  ["XXXL", 60],
  ["4XL", 70],
  ["6", 10],
  ["8", 20],
  ["10", 30],
  ["12", 40],
  ["14", 50],
]);

export function publicationTitlePresentation(title: string): Readonly<{
  title: string;
  size: string | null;
}> {
  const match = PUBLICATION_SIZE_PATTERN.exec(title);
  const matchedSize = match?.[2];
  if (!match || !matchedSize) return { title, size: null };

  const sizeStart = match.index + (match[1]?.length ?? 0);
  const titleWithoutSize = (
    title.slice(0, sizeStart) + title.slice(sizeStart + matchedSize.length)
  ).replace(/\s{2,}/gu, " ").trim();

  return {
    title: titleWithoutSize || title,
    size: matchedSize.toUpperCase(),
  };
}

export function comparePublicationTitlesBySize(
  leftTitle: string,
  rightTitle: string,
): number {
  return sizeOrder(publicationTitlePresentation(leftTitle).size)
    - sizeOrder(publicationTitlePresentation(rightTitle).size);
}

function sizeOrder(size: string | null): number {
  return size
    ? PUBLICATION_SIZE_ORDER.get(size) ?? Number.MAX_SAFE_INTEGER
    : Number.MAX_SAFE_INTEGER;
}


/** El atributo oficial tiene prioridad; los números de packs no son talles. */
export function resolvePublicationSize(publication: Readonly<{
  title: string;
  attributes?: readonly Readonly<{ id: string; value: string | null }>[];
}>): string | null {
  const official = publication.attributes?.find(a => a.id.trim().toUpperCase() === "SIZE")?.value?.trim();
  if (official) return official;
  const explicit = /\b(?:TALLE|TALLA|SIZE)\s*[:#-]?\s*(4XL|3XL|2XL|XXXL|XXL|XL|XS|S|M|L|14|12|10|8|6)(?=\s|$|[,.;])/iu.exec(publication.title);
  return explicit?.[1]?.toUpperCase() ?? null;
}

export function compareResolvedPublicationSizes(left: Parameters<typeof resolvePublicationSize>[0], right: Parameters<typeof resolvePublicationSize>[0]): number {
  return sizeOrder(resolvePublicationSize(left)?.toUpperCase() ?? null) - sizeOrder(resolvePublicationSize(right)?.toUpperCase() ?? null);
}
