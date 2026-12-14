import {saelColors} from "./sael-colors";
export const KEEP="Conservar como en la imagen";
export const CUSTOM="Personalizado";
export const variantFields=[
  {key:"pose",label:"Postura",options:[KEEP,"Parada, natural","Parada frontal","Sentada","Caminando","Movimiento espontáneo","Una mano cerca del bolsillo","Brazos relajados","De espaldas","Tres cuartos de espalda",CUSTOM]},
  {key:"frame",label:"Encuadre",options:[KEEP,"Medio cuerpo","Cuerpo completo","Solo prenda","Detalle del estampado","Detalle de confección",CUSTOM]},
  {key:"scene",label:"Escenario",options:[KEEP,"Estudio fotográfico","Exterior al aire libre","Parque con árboles","Plaza","Casa — interior","Casa — exterior","Cine","Calle urbana","Jardín","Patio o terraza","Playa","Bosque","Montaña",CUSTOM]},
  {key:"focus",label:"Nitidez del fondo",options:[KEEP,"Fondo nítido, sin desenfoque","Todo en foco","Desenfoque suave","Bokeh",CUSTOM]},
  {key:"color",label:"Color de remera / buzo",options:[KEEP,...saelColors,CUSTOM]},
  {key:"pants",label:"Ropa inferior",options:[KEEP,"Jean recto azul","Jean azul claro","Jean negro","Jean wide leg","Pantalón de vestir / profesional","Pantalón recto","Pantalón de lino","Jogger","Short","Pollera",CUSTOM]},
  {key:"shoes",label:"Calzado",options:[KEEP,"Zapatillas blancas","Zapatillas negras","Zapatillas deportivas","Sandalias","Mocasines","Botitas",CUSTOM]},
] as const;
export type VariantConfig=Record<string,string>;
export function initialVariant():VariantConfig {
  return Object.fromEntries([...variantFields.map(f=>[f.key,KEEP]),["extra",""]]);
}
export function normalizeVariant(input:unknown):VariantConfig {
  const c=initialVariant();
  if(!input||typeof input!=="object")return c;
  const source=input as Record<string,unknown>;
  for(const field of variantFields){
    const value=source[field.key];
    if(typeof value==="string"&&(field.options as readonly string[]).includes(value))c[field.key]=value;
    const custom=source[field.key+"Custom"];
    if(typeof custom==="string")c[field.key+"Custom"]=custom.slice(0,2000);
  }
  if(typeof source.extra==="string")c.extra=source.extra.slice(0,4000);
  return c;
}
export function buildVariant(input:VariantConfig):string{
  const c=normalizeVariant(input);
  const changes:string[]=[];
  const colorChange=c.color===CUSTOM?c.colorCustom?.trim():c.color===KEEP?"":c.color;
  const frames:Record<string,string>={
    "Medio cuerpo":"Desde la parte superior de la cabeza hasta la mitad de los muslos, prenda completa sin recortes, sin calzado visible.",
    "Cuerpo completo":"Desde la cabeza hasta la totalidad del calzado, pies completos y margen arriba y abajo. No recortar piernas ni zapatos.",
    "Solo prenda":"Desde el cuello hasta debajo del dobladillo; mostrar ambas mangas y la totalidad de la prenda.",
    "Detalle del estampado":"Acercamiento al estampado completo aplicado sobre el tejido, sin separarlo de la prenda.",
    "Detalle de confección":"Acercamiento a las terminaciones reales de la prenda, sin inventar texturas.",
  };
  for(const f of variantFields){
    const value=c[f.key];
    if(value===KEEP)continue;
    const chosen=value===CUSTOM?c[f.key+"Custom"]?.trim():value;
    if(!chosen)continue;
    if(f.key==="shoes"&&["Medio cuerpo","Solo prenda","Detalle del estampado","Detalle de confección"].includes(c.frame??""))continue;
    if(f.key==="pants"&&["Detalle del estampado","Detalle de confección"].includes(c.frame??""))continue;
    changes.push("- "+f.label+": "+chosen+"."+(f.key==="color"?" Cambiar exclusivamente el color base de la tela. Mantener exactamente los colores, transparencias, formas, letras, tamaño y posición del estampado; conservar costuras, moldería, textura y sombras naturales. Las zonas transparentes deben mostrar el nuevo color de la tela.":"")+(f.key==="frame"&&frames[chosen]?" "+frames[chosen]:"")+(f.key==="focus"&&["Fondo nítido, sin desenfoque","Todo en foco"].includes(chosen)?" Mantener modelo, prenda y escenario enfocados, sin difuminado artificial.":""));
  }
  if(c.extra?.trim())changes.push("- Indicaciones adicionales: "+c.extra.trim());
  return [
    "Generá una nueva fotografía utilizando como referencia la última imagen generada de este producto en esta conversación. No vuelvas a crear la modelo desde cero.",
    "Conservá exactamente la misma modelo, su identidad facial, edad aparente, contextura, cabello y ojos, y la misma prenda: estampado, letras, escala, ubicación, moldería, tejido, cuello, mangas, costuras, largo y calce. "+(colorChange?"El único cambio permitido en la prenda es el color base de la tela indicado abajo; no recolorees el estampado.":"Conservá también el color original de la tela.")+" No cambies la identidad ni el diseño del producto. Conservá todo lo que no se solicite cambiar.",
    changes.length?"CAMBIOS SOLICITADOS (obligatorios):\n"+changes.join("\n"):"Creá una variante con una postura natural distinta, manteniendo los demás elementos de la imagen.",
    "Respetá la edad de la modelo y una presentación comercial apropiada. No levantes ni ocultes la prenda; mantené el estampado fiel y físicamente integrado, algodón y denim naturales, sin textura de telaraña ni accesorios nuevos no solicitados. Si la espalda es visible, mantené sus terminaciones nítidas y no inventes detalles posteriores. Generá una sola fotografía fotorrealista, sin collage, con el formato original salvo indicación expresa."
  ].join("\n\n");
}
