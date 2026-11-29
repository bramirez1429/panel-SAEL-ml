import { describe, expect, it } from "vitest";
import { compareResolvedPublicationSizes, resolvePublicationSize } from "./publication-size";

describe("talle de publicación", () => {
  it("prioriza SIZE aunque el título contenga números de packs", () => {
    expect(resolvePublicationSize({ title: "Remeras Nena Pack 6 Pack 10 3 Unidades", attributes: [{ id: "SIZE", value: "10" }] })).toBe("10");
  });
  it("no interpreta cantidades de pack como talles", () => {
    expect(resolvePublicationSize({ title: "Remeras Nena Pack 6 3 Unidades" })).toBeNull();
  });
  it("acepta un talle explícito si falta el atributo", () => {
    expect(resolvePublicationSize({ title: "Remera Pack 6 Talle 12" })).toBe("12");
  });
  it("ordena por atributo real", () => {
    expect(compareResolvedPublicationSizes({ title: "Pack 6", attributes: [{id:"SIZE",value:"10"}] }, { title: "Pack 10", attributes: [{id:"SIZE",value:"6"}] })).toBeGreaterThan(0);
  });
});
