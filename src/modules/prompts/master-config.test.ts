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
  it("personaliza escenario, conserva fondo nítido y agrega instrucciones extra",()=>{
    const cat="remeras-nina";
    let c=changeConfig(cat,defaultConfig(cat),"background","Personalizado");
    c=changeConfig(cat,c,"backgroundCustom","Marte con montañas rojizas");
    c=changeConfig(cat,c,"backgroundFocus","Fondo nítido, sin desenfoque");
    c=changeConfig(cat,c,"extra","Viento suave en el cabello");
    const text=renderMaster(cat,buildMaster(cat,c));
    expect(text).toContain("Marte con montañas rojizas");
    expect(text).toContain("escenario nítido y reconocible");
    expect(text).not.toContain("fondo ligeramente desenfocado");
    expect(text).toContain("Viento suave en el cabello");
  });
  it("sincroniza la vista trasera y la referencia opcional",()=>{
    const cat="buzos-mujer";
    let c=changeConfig(cat,defaultConfig(cat),"rearView","Sí, claramente visible");
    expect(c.orientation).toBe("Tres cuartos de espalda");
    c=changeConfig(cat,c,"backRef","Sí");
    const text=renderMaster(cat,buildMaster(cat,c));
    expect(text).toContain("VISTA TRASERA Y NITIDEZ");
    expect(text).toContain("IMAGEN 2 — VISTA POSTERIOR");
    expect(text).toContain("Sin desenfoque");
    c=changeConfig(cat,c,"rearView","No");
    expect(renderMaster(cat,buildMaster(cat,c))).not.toContain("IMAGEN 2 — VISTA POSTERIOR");
  });
  it("acepta una foto de modelo como referencia principal sin exigir maniquí",()=>{
    const cat="remeras-nina";
    const c=changeConfig(cat,defaultConfig(cat),"primaryRef","Modelo vistiendo la prenda");
    const text=renderMaster(cat,buildMaster(cat,c));
    expect(text).toContain("IMAGEN 1 — OBLIGATORIA: MODELO VISTIENDO LA PRENDA");
    expect(text).not.toContain("maniquí invisible");
    expect(text).not.toContain("IMAGEN 2");
  });
  it("omite el archivo gráfico para una prenda lisa",()=>{
    const c=changeConfig("buzos-mujer",defaultConfig("buzos-mujer"),"print","Prenda lisa");
    const text=renderMaster("buzos-mujer",buildMaster("buzos-mujer",c));
    expect(text).not.toContain("REPRODUCCIÓN EXACTA DEL ESTAMPADO");
    expect(text).toContain("PRENDA LISA");
  });
});
