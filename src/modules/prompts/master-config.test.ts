import { describe,it,expect } from "vitest";
import { buildMaster,defaultConfig,changeConfig,fieldGroups,renderMaster } from "./master-config";
describe("prompt maestro",()=>{
  it("genera las cuatro categorías sin mezclar edades ni referencias no elegidas",()=>{
    for(const category of ["remeras-nina","buzos-nina","remeras-mujer","buzos-mujer"] as const){
      const text=renderMaster(category,buildMaster(category,defaultConfig(category)));
      expect(text).toContain("IMAGEN 1");
      expect(text).not.toContain("IMAGEN 2");
      expect(text).not.toContain("ARCHIVO GRÁFICO ORIGINAL");
      expect(text).toContain(category.endsWith("nina")?"10 años":"40 años");
      expect(text).not.toContain(category.endsWith("nina")?"40 años":"10 años");
      expect(text).toContain("INTEGRACIÓN FÍSICA DEL ESTAMPADO");
    }
  });
  it("numera solo las referencias adjuntas",()=>{
    let c=defaultConfig("remeras-nina");
    c=changeConfig("remeras-nina",c,"modelRef","Sí");
    const text=renderMaster("remeras-nina",buildMaster("remeras-nina",c));
    expect(text).toContain("IMAGEN 2 — MODELO DE REFERENCIA");
    expect(text).not.toContain("IMAGEN 3");
    expect(text).not.toContain("IMAGEN 2 — ESTAMPADO");
  });
  it("aplica el preset y oculta opciones adultas a la niña",()=>{
    const c=changeConfig("remeras-nina",defaultConfig("remeras-nina"),"photo","Fotografía alternativa");
    expect(c.pose).toBe("Sentada");
    expect(c.frame).toBe("Medio cuerpo");
    expect(fieldGroups("remeras-nina",c).flatMap(g=>g.fields).find(f=>f.key==="pose")?.options).not.toContain("Parada, mano en la cadera");
  });
  it("omite el archivo gráfico para una prenda lisa",()=>{
    const c=changeConfig("buzos-mujer",defaultConfig("buzos-mujer"),"print","Prenda lisa");
    const text=renderMaster("buzos-mujer",buildMaster("buzos-mujer",c));
    expect(text).not.toContain("REPRODUCCIÓN EXACTA DEL ESTAMPADO");
    expect(text).toContain("PRENDA LISA");
  });
});
