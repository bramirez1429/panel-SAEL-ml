import {describe,it,expect} from "vitest";
import {buildVariant,initialVariant,CUSTOM} from "./variant-config";
describe("prompt corto de variante",()=>{
  it("conserva identidad y producto sin exigir nuevas referencias",()=>{
    const text=buildVariant(initialVariant());
    expect(text).toContain("última imagen generada");
    expect(text).toContain("misma modelo");
    expect(text).not.toContain("maniquí");
  });
  it("aplica cambios personalizados y omite calzado cuando no es visible",()=>{
    const text=buildVariant({...initialVariant(),pose:"Caminando",scene:CUSTOM,sceneCustom:"Marte",frame:"Medio cuerpo",shoes:"Zapatillas blancas",extra:"Luz de tarde"});
    expect(text).toContain("Marte");
    expect(text).toContain("Caminando");
    expect(text).toContain("Luz de tarde");
    expect(text).not.toContain("Zapatillas blancas");
  });
  it("cambia únicamente el color base usando la paleta SAEL",()=>{
    const text=buildVariant({...initialVariant(),color:"Rojo SAEL #E70012"});
    expect(text).toContain("Rojo SAEL #E70012");
    expect(text).toContain("no recolorees el estampado");
    expect(text).not.toContain("Conservá también el color original de la tela");
    expect(buildVariant(initialVariant())).toContain("Conservá también el color original de la tela");
  });
  it("admite color personalizado",()=>{
    const text=buildVariant({...initialVariant(),color:CUSTOM,colorCustom:"Azul petróleo #145A66"});
    expect(text).toContain("Azul petróleo #145A66");
    expect(text).toContain("Cambiar exclusivamente el color base de la tela");
  });
  it("exige pies completos y calzado seleccionado",()=>{
    const text=buildVariant({...initialVariant(),frame:"Cuerpo completo",shoes:"Mocasines"});
    expect(text).toContain("pies completos");
    expect(text).toContain("Mocasines");
  });
});
