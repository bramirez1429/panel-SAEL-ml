import { describe, expect, it } from "vitest";
import { splitPrompt, replaceBlock } from "./prompts.model";
describe("editor de prompts", () => {
  it("detecta numeración normal, markdown y emoji sin alterar el contenido", () => {
    const original = "Objetivo:\r\n\r\n1. Modelo\r\nTexto\r\n**3) Tela**\r\nAlgodón\r\n## 4 - Estampado\r\nDetalle\r\n5️⃣ Iluminación\r\nSuave";
    const blocks = splitPrompt(original);
    expect(blocks.map(b => b.number)).toEqual([null, "1", "3", "4", "5"]);
    expect(blocks.map(b => b.text).join("")).toBe(original);
    const fourth = blocks.find(b => b.number === "4")!;
    expect(replaceBlock(original, fourth, fourth.text.replace("Detalle", "Nítido"))).toBe(original.replace("Detalle", "Nítido"));
  });
  it("conserva los prompts sin numeración", () => {
    expect(splitPrompt("Texto libre")[0]?.text).toBe("Texto libre");
    expect(splitPrompt("")).toEqual([]);
  });
});
