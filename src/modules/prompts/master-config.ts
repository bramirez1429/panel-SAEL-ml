import { kidsSource, womenSource, type SourceBlock } from "./master-source";
import type { CategoryId } from "./prompts.model";

export type Field = { key: string; label: string; options: readonly string[]; custom?: boolean; description?: string };
export type Config = Record<string, string>;
export type Section = { title: string; body: string };
export type FieldGroup = { title: string; fields: Field[] };
const ORIGINAL = "Conservar original";
const PERSONAL = "Personalizado";
const YES = "Sí";
const NO = "No";
export const presets = [
  { label: "Principal del catálogo", pose: "Parada, pose comercial natural", frame: "Medio cuerpo", orientation: "Ligeramente girada" },
  { label: "Vestimenta completa", pose: "Parada, pose comercial natural", frame: "Cuerpo completo", orientation: "Ligeramente girada" },
  { label: "Fotografía alternativa", pose: "Sentada", frame: "Medio cuerpo", orientation: "Ligeramente girada" },
  { label: "Campaña comercial", pose: "Sentada", frame: "Cuerpo completo", orientation: "Ligeramente girada" },
  { label: "Producto protagonista", pose: "Parada, frontal", frame: "Solo prenda", orientation: "Frontal" },
  { label: "Detalle del diseño", pose: "Parada, frontal", frame: "Detalle del estampado", orientation: "Frontal" },
  { label: "Calidad del algodón", pose: "Parada, frontal", frame: "Detalle de confección", orientation: "Frontal" },
  { label: "Personalizada", pose: "Parada, pose comercial natural", frame: "Medio cuerpo", orientation: "Ligeramente girada" },
] as const;
const f = (key: string, label: string, options: readonly string[], custom = false): Field => ({ key, label, options: custom ? [...options, PERSONAL] : options, custom });
export function isKids(category: CategoryId) { return category.endsWith("-nina"); }
export function isSweatshirt(category: CategoryId) { return category.startsWith("buzos"); }
export function rearVisible(c: Config) { return ["Espalda","Tres cuartos de espalda","Perfil con espalda visible"].includes(c.orientation??""); }
const rearViewFor = (orientation: string) => orientation === "Espalda" ? "Vista completa de espalda" : orientation === "Tres cuartos de espalda" ? "Sí, claramente visible" : orientation === "Perfil con espalda visible" ? "Sí, parcialmente" : "No";
const rearOrientations: Record<string,string> = {"Sí, parcialmente":"Perfil con espalda visible","Sí, claramente visible":"Tres cuartos de espalda","Vista completa de espalda":"Espalda"};
export function fieldGroups(category: CategoryId, c: Config): FieldGroup[] {
  const kid = isKids(category), buzo = isSweatshirt(category);
  const reference = c.modelRef === YES || c.primaryRef === "Modelo vistiendo la prenda";
  const full = c.frame === "Cuerpo completo";
  const garment = buzo ? "buzo" : "remera";
  const faceVisible = !["Solo prenda","Detalle del estampado","Detalle de confección","Detalle del escote"].includes(c.frame ?? "") && c.orientation !== "Espalda";
  return [
    { title: "Fotografía y referencias", fields: [
      f("primaryRef","Referencia principal",["Maniquí invisible","Prenda sola","Modelo vistiendo la prenda"]),
      f("photo", "Tipo de fotografía", presets.map(p => p.label)),
      ...(c.photo === "Personalizada" ? [{key:"photoCustom",label:"Describir fotografía personalizada (opcional)",options:[]}] : []),
      f("printRef", "¿Adjuntar imagen del estampado?", [NO, YES]),
      ...(c.primaryRef!=="Modelo vistiendo la prenda"?[f("modelRef", "¿Adjuntar modelo de referencia?", [NO, YES])]:[]),
      ...(rearVisible(c) ? [f("backRef", "¿Adjuntar vista posterior de la prenda?", [NO, YES])] : []),
    ] },
    { title: "Modelo", fields: [
      ...(!reference ? [
        f("age", "Edad", (kid ? [4,6,8,10,12] : [25,30,35,38,40,45,50,55,60]).map(n=>n+" años"),true),
        f("model", "Estilo de modelo", kid ? ["Natural y carismática","Alegre y expresiva","Catálogo infantil natural"] : ["Natural y elegante","Moderna y cotidiana","Catálogo femenino premium"],true),
        ...(!kid ? [f("build", "Contextura física", ["Media, natural y proporcionada","Delgada","Curvilínea","Talle grande"],true)] : []),
        f("hairColor", "Color de cabello", ["Castaño medio","Castaño oscuro","Castaño claro","Negro","Rubio","Pelirrojo"],true),
        f("hairStyle", "Peinado", ["Largo, suelto y ligeramente ondulado","Largo y lacio","Media melena","Recogido","Cola de caballo","Corto natural"],true),
        f("eyes", "Ojos", ["Marrones","Verdes","Celestes","Avellana","Oscuros"],true),
        f("skin", "Tono de piel", ["Natural","Clara","Media","Morena","Oscura"],true),
        ...(!kid ? [f("makeup", "Maquillaje", ["Natural, suave y discreto","Sin maquillaje"])] : []),
      ] : []),
      ...(faceVisible ? [
        f("expression", "Expresión", ["Sonrisa amplia mostrando los dientes","Sonrisa suave y natural","Alegre y espontánea","Expresión relajada y natural"],true),
        f("gaze", "Mirada", ["Hacia la cámara","Ligeramente fuera de cámara"],true),
        f("head", "Cabeza", ["Inclinación lateral sutil","Recta, natural"],true),
      ] : []),
    ] },
    { title: "Postura y encuadre", fields: [
      f("pose", "Postura", ["Parada, pose comercial natural","Parada, frontal",...(kid?[]:["Parada, mano en la cadera","Caminando"]),"Sentada","Parada, movimiento espontáneo", "Postura personalizada"]),
      ...(c.pose === "Postura personalizada" ? [{key:"poseCustom",label:"Describir postura personalizada",options:[]}] : []),
      f("orientation", "Orientación", ["Frontal","Ligeramente girada","Tres cuartos","Perfil","Perfil con espalda visible","Tres cuartos de espalda","Espalda"]),
      f("rearView","Vista trasera de la prenda",["No","Sí, parcialmente","Sí, claramente visible","Vista completa de espalda"]),
      ...(rearVisible(c)?[f("rearFocus","Nitidez de la espalda",["Nítida","Muy nítida","Sin desenfoque","Todo en foco"])]:[]),
      f("frame", "Encuadre", ["Medio cuerpo","Cuerpo completo","Solo prenda","Detalle del estampado",...(!buzo?["Detalle del escote"]:[]),"Detalle de confección"],true),
      ...(c.frame === "Detalle de confección" ? [f("detail","Zona de detalle",buzo?["Cuello","Puño","Manga","Costura","Dobladillo","Tejido","Capucha (si existe)"]:["Escote","Cuello","Manga","Costura","Dobladillo","Algodón","Terminación lateral"])] : []),
      f("hands","Posición de las manos",["Automática según la postura","Brazos relajados","Una mano cerca del bolsillo",...(kid?[]:["Una mano en la cadera"]),...(c.pose==="Sentada"?["Manos apoyadas en los muslos"]:[])]),
      ...(c.pose === "Sentada" ? [f("seat","Asiento",["Banco de madera clara","Banqueta blanca minimalista",...(kid?[]:["Sillón neutro"])])] : []),
    ] },
    { title: "Prenda y estampado", fields: [
      f("color","Color del "+garment,[ORIGINAL,"Blanco","Negro","Rojo SAEL #E70012","Bordó vino #902333","Rosa empolvado #DC9B99","Lila","Gris","Crema natural #F2EFE7","Crema manteca","Marrón chocolate","Caramelo medio #A3694F","Caramelo claro #AB7155","Azul Aedo"],true),
      f("size","Talle", [ORIGINAL,...(kid?["4","6","8","10","12"]:buzo?["S/M","L","XL/2XL"]:["S","M","L","XL","2XL","3XL"])]),
      f("neck","Cuello / escote", [ORIGINAL,...(buzo?["Redondo","Capucha"]:["Escote redondo","Escote en V"])]),
      f("fabric","Tejido", [ORIGINAL,...(buzo?["Frisa de algodón","Rústico de algodón"]:["Jersey algodón 24/1","Jersey algodón 20/1","Jersey algodón 30/1"])],true),
      f("print","Estampado", ["Según referencia original","Prenda lisa"]),
      ...(c.print !== "Prenda lisa" ? [
        f("technique","Técnica del estampado",[ORIGINAL,"DTF","Vinilo textil"]),
        f("printSize","Ancho del estampado",[ORIGINAL,...(kid?["15 cm","16 cm","17 cm"]:["20 cm","21 cm","22 cm"])],true),
        f("printDistance","Distancia respecto al cuello",[ORIGINAL,"4 cm"],true),
      ] : []),
    ] },
    { title: "Vestimenta complementaria", fields: [
      f("jeanColor","Color del jean",["Azul índigo medio","Azul claro","Azul oscuro","Negro","Blanco"],true),
      f("jeanCut","Corte del jean",kid?["Recto infantil","Holgado infantil"]:["Recto","Mom jean","Wide leg","Slim"],true),
      ...(full ? [f("shoes","Calzado",kid?["Zapatillas blancas","Zapatillas neutras"]:["Zapatillas blancas","Sandalias","Mocasines"],true)] : []),
      ...(!kid ? [f("accessories","Accesorios",["Sin accesorios","Aros pequeños","Anillo sencillo","Pulsera delicada","Reloj minimalista"],true)] : []),
    ] },
    { title: "Escenario y fotografía", fields: [
      f("background","Escenario",["Ladrillos blancos, ventanal y plantas","Blanco puro","Blanco grisáceo","Gris claro","Estudio minimalista","Ambiente moderno","Exterior al aire libre","Parque con árboles y césped","Jardín","Calle urbana","Plaza","Playa","Montaña","Bosque","Patio o terraza","Interior de una casa"],true),
      f("backgroundFocus","Nitidez del fondo",["Fondo ligeramente desenfocado","Fondo nítido, sin desenfoque","Todo en foco (modelo y escenario)","Fondo desenfocado tipo bokeh"],true),
      f("light","Iluminación",["Blanca neutra, suave y difusa","Luz natural difusa","Softbox de estudio, blanco neutro","Luz natural de exterior","Luz suave de tarde"],true),
      f("camera","Cámara",["Canon EOS R5","Cámara profesional de formato completo"]),
      f("lens","Objetivo",["50 mm","85 mm","Macro para detalle"],true),
      f("format","Formato",["Vertical 4:5","Cuadrado 1:1","Vertical 3:4","Vertical 9:16","Horizontal 3:2"]),
      f("resolution","Resolución",["Máxima disponible, preferentemente 4K","Máxima resolución disponible"]),
    ] },
  ];
}
export function defaultConfig(category: CategoryId): Config {
  const kid=isKids(category);
  return {
    primaryRef:"Maniquí invisible",photo: presets[0].label, printRef:NO, modelRef:NO, backRef:NO, age:kid?"10 años":"40 años",
    model:kid?"Natural y carismática":"Natural y elegante",build:"Media, natural y proporcionada",
    hairColor:"Castaño medio",hairStyle:"Largo, suelto y ligeramente ondulado",eyes:"Marrones",skin:"Natural",
    makeup:"Natural, suave y discreto",expression:"Sonrisa amplia mostrando los dientes",gaze:"Hacia la cámara",head:"Inclinación lateral sutil",
    pose:presets[0].pose,orientation:presets[0].orientation,frame:presets[0].frame,detail:isSweatshirt(category)?"Tejido":"Algodón",
    hands:"Automática según la postura",seat:"Banco de madera clara",color:ORIGINAL,size:ORIGINAL,neck:ORIGINAL,fabric:ORIGINAL,
    print:"Según referencia original",technique:ORIGINAL,printSize:ORIGINAL,printDistance:ORIGINAL,
    jeanColor:"Azul índigo medio",jeanCut:kid?"Recto infantil":"Recto",shoes:"Zapatillas blancas",accessories:"Sin accesorios",
    rearView:"No",rearFocus:"Sin desenfoque",backgroundFocus:"Fondo ligeramente desenfocado",extra:"",background:"Ladrillos blancos, ventanal y plantas",light:"Blanca neutra, suave y difusa",camera:"Canon EOS R5",lens:"50 mm",format:"Vertical 4:5",resolution:"Máxima disponible, preferentemente 4K",
  };
}
export function normalizeConfig(category: CategoryId, input: unknown): Config {
  const result=defaultConfig(category);
  if(input && typeof input==="object") {
    for(const [k,v] of Object.entries(input)) if(typeof v==="string" && (k in result || k.endsWith("Custom"))) result[k]=v.slice(0,3000);
  }
  result.rearView=rearViewFor(result.orientation??"");
  // Solo valores válidos de cada categoría; no reutiliza opciones adultas en niños.
  for(const group of fieldGroups(category,result)) for(const field of group.fields) {
    if(field.options.length && !field.options.includes(result[field.key]??"")) result[field.key]=defaultConfig(category)[field.key]??field.options[0]??"";
  }
  if(result.primaryRef==="Modelo vistiendo la prenda")result.modelRef=NO;
  result.rearView=rearViewFor(result.orientation??"");
  if(rearVisible(result)&&["Detalle del estampado","Detalle del escote"].includes(result.frame??"")){result.frame="Detalle de confección";result.photo="Personalizada";}
  if(result.print==="Prenda lisa") {result.printRef=NO;if(result.frame==="Detalle del estampado"){result.frame="Detalle de confección";result.photo="Personalizada";}}
  return result;
}
export function changeConfig(category: CategoryId, current: Config, key: string, value: string): Config {
  const next={...current,[key]:value};
  if(key==="photo") {
    const p=presets.find(item=>item.label===value);
    if(p && p.label!=="Personalizada") Object.assign(next,{pose:p.pose,frame:p.frame,orientation:p.orientation,hands:"Automática según la postura"});
  }
  if(key==="rearView"){
    next.orientation=rearOrientations[value]??(rearVisible(current)?"Frontal":current.orientation??"Frontal");
    next.photo="Personalizada";
  }
  if(["pose","frame","orientation"].includes(key)) next.photo="Personalizada";
  if(key==="pose") next.hands="Automática según la postura";
  if(rearVisible(next)&&["Detalle del estampado","Detalle del escote"].includes(next.frame??"")){next.frame="Detalle de confección";next.photo="Personalizada";}
  if(key==="print" && value==="Prenda lisa") { next.printRef=NO; if(next.frame==="Detalle del estampado"){ next.frame="Detalle de confección";next.photo="Personalizada"; } }
  if(key==="printRef" && value===YES) next.print="Según referencia original";
  return normalizeConfig(category,next);
}
const val=(c:Config,k:string)=>c[k]===PERSONAL?(c[k+"Custom"]?.trim()||"Según referencia original"):(c[k]??"");
function modelAge(category:CategoryId,c:Config){
  if(c.age!==PERSONAL)return val(c,"age");
  const n=/^\s*(\d{1,3})(?:\s*años)?\s*$/i.exec(c.ageCustom??"");
  const a=n?Number(n[1]):0;
  return (isKids(category)?a>=4&&a<=12:a>=18&&a<=100)?a+" años":defaultConfig(category).age!;
}
const show=(c:Config,k:string)=>val(c,k)!==ORIGINAL;
function adapted(text:string,buzo:boolean) {
  return buzo?text.replace(/\bremeras\b/gi,"prendas").replace(/\bremera\b/gi,"prenda").replace(/\bREMERAS\b/g,"PRENDAS").replace(/\bREMERA\b/g,"PRENDA"):text;
}
function selectOption(block: SourceBlock|undefined, marker: string) {
  if(!block) return "";
  const matches=[...block.body.matchAll(/^### OPCIÓN ([A-Z0-9]+) — .+$/gm)];
  const i=matches.findIndex(m=>m[1]===marker);
  const m=matches[i]; if(i<0||!m) return "";
  return block.body.slice((m.index??0)+m[0].length,matches[i+1]?.index??block.body.length).trim();
}
function stripLines(s:string,re:RegExp){return s.split("\n").filter(l=>!re.test(l)).join("\n").replace(/\n{3,}/g,"\n\n").trim()}
export function buildMaster(category: CategoryId, input: Config): Section[] {
  const c=normalizeConfig(category,input),kid=isKids(category),buzo=isSweatshirt(category),s=kid?kidsSource:womenSource;
  const source=(k:number,w:number)=>s[kid?k:w];
  const out:Section[]=[];
  const primaryModel=c.primaryRef==="Modelo vistiendo la prenda";
  const mannequin=c.primaryRef==="Maniquí invisible";
  const add=(title:string,body:string)=>{
    if(!mannequin)body=body.replace(/^.*Eliminar cualquier elemento visual perteneciente al maniquí invisible\..*$/gm,"").replace(/maniquí invisible/gi,"producto de referencia").replace(/del maniquí\b/gi,"del producto de referencia");
    if(body.trim())out.push({title,body:adapted(body,buzo)});
  };
  const raw=(k:number,w:number,title?:string,filter?:(v:string)=>string)=>{const b=source(k,w);if(b)add(title??adapted(b.title,buzo),filter?filter(b.body):b.body);};
  const garmentArticle=buzo?"el buzo":"la remera", audience=kid?"infantil":"femenina adulta", ref=primaryModel||c.modelRef===YES;
  const printed=c.print!=="Prenda lisa", printRef=printed&&c.printRef===YES, back=rearVisible(c)&&c.backRef===YES;
  const detail=["Detalle del estampado","Detalle de confección","Detalle del escote"].includes(c.frame??"");
  const face=!detail&&c.frame!=="Solo prenda"&&c.orientation!=="Espalda";
  const jeanVisible=["Medio cuerpo","Cuerpo completo","Solo prenda"].includes(c.frame??"");
  const age=modelAge(category,c);
  const person=ref?"la modelo de referencia":(kid?"una niña de ":"una mujer adulta de ")+age;
  add("OBJETIVO PRINCIPAL","Crear una única fotografía comercial premium fotorrealista de indumentaria "+audience+" para e-commerce. Vestir a "+person+" con "+garmentArticle+" del maniquí invisible, respetando exactamente su confección, diseño, proporciones, calce y terminaciones. Priorizar fidelidad del producto y realismo humano y textil. La imagen debe parecer una sesión profesional real, sin apariencia de render. Tipo de fotografía: "+(c.photo==="Personalizada"?(c.photoCustom?.trim()||"según configuración seleccionada"):c.photo)+".");
  let images=["**IMAGEN 1 — OBLIGATORIA: "+(c.primaryRef??"Maniquí invisible").toUpperCase()+"**\nReferencia prioritaria de moldería, ancho, largo, tejido, escote, mangas, costuras, dobladillos, color, proporciones y estampado original."+(primaryModel?" Conservar también la identidad, edad aparente, facciones, cabello y proporciones de la modelo de esta imagen.":"")];
  if(printRef) images.push("**IMAGEN "+(images.length+1)+" — ESTAMPADO ORIGINAL**\nUsar el archivo gráfico adjunto, preferentemente PNG transparente, para preservar letras, colores, transparencias y diseño. La escala y posición se rigen por el maniquí.");
  if(ref&&!primaryModel) images.push("**IMAGEN "+(images.length+1)+" — MODELO DE REFERENCIA**\nConservar su identidad visual, facciones, edad aparente, contextura, proporciones, cabello, ojos y piel; no generar otra identidad. Debe corresponder a la categoría "+audience+".");
  if(back) images.push("**IMAGEN "+(images.length+1)+" — VISTA POSTERIOR**\nUtilizar la vista posterior adjunta como referencia obligatoria de la confección trasera.");
  add("REFERENCIAS VISUALES",images.join("\n\n"));
  add("MODELO — IDENTIDAD Y PRESENCIA COMERCIAL",ref?"Vestir a la misma modelo de referencia, manteniendo su identidad y proporciones naturales; no alterar edad, contextura o características físicas.":(kid?"Niña":"Mujer adulta")+" de "+age+", "+val(c,"model")+". Proporciones anatómicas correspondientes a su edad, rostro humano, expresivo y fotogénico, sin apariencia de muñeca ni simetría digital artificial."+(!kid?" Contextura: "+val(c,"build")+". No modificar artificialmente cintura, brazos, piernas ni caderas.":" Sin maquillaje, sin rasgos adultos ni poses insinuantes.")+" Cabello "+val(c,"hairColor")+", "+val(c,"hairStyle")+". Ojos "+val(c,"eyes")+". Piel: "+val(c,"skin")+".");
  if(face){
    if(c.expression==="Sonrisa amplia mostrando los dientes") raw(4,4,"EXPRESIÓN FACIAL — SONRISA NATURAL",v=>v.replace(/10 años/g,ref?"su edad aparente":age));
    else add("EXPRESIÓN FACIAL",val(c,"expression")+". Expresión auténtica, fotogénica y acorde a la edad. Evitar mirada vacía, gestos forzados, dentadura deformada y retoque excesivo.");
    raw(5,5,"REALISMO FACIAL Y CUTÁNEO");
    if(!kid)add("MAQUILLAJE",ref?"Conservar el aspecto de la modelo de referencia; no añadir retoques artificiales.":c.makeup==="Sin maquillaje"?"No aplicar maquillaje.":"Maquillaje extremadamente discreto: base ligera, labios neutros, cejas y pestañas naturales, acabado mate. Mantener textura y líneas de expresión; no usar maquillaje de pasarela.");
    add("CABELLO — REALISMO HUMANO",(ref?"Conservar el cabello de referencia.":"Cabello "+val(c,"hairColor")+", "+val(c,"hairStyle")+".")+" Volumen, nacimiento, reflejos y mechones naturales. No usar textura sintética ni brillo plástico. Mantener el cabello apartado del escote y del estampado.");
  }
  raw(7,8,"ACTITUD Y DIRECCIÓN",v=>stripLines(v,/mujeres adultas de entre 35 y 55 años|sonrisa|miradas vacías/i));
  const poses=kid?{"Parada, pose comercial natural":"1","Parada, frontal":"2","Sentada":"3","Parada, movimiento espontáneo":"4"}:{"Parada, pose comercial natural":"1","Parada, frontal":"2","Parada, mano en la cadera":"3","Sentada":"4","Parada, movimiento espontáneo":"5","Caminando":"6"};
  const poseId=(poses as Record<string,string>)[c.pose??""];
  let pose=poseId?selectOption(source(8,9),poseId):c.poseCustom?.trim()||"Postura comercial natural apropiada a la edad.";
  if(poseId)pose=stripLines(pose,/sonrisa|mirada|rostro orientad|cabeza|banco de madera|mano dentro|manos apoyadas|torso frontal|cuerpo ligeramente girado/i);
  if(c.pose==="Sentada")pose="Modelo sentada sobre "+val(c,"seat")+".\n\n"+pose;
  add("POSTURA SELECCIONADA",c.pose+".\n\n"+pose+"\n\nManos: "+val(c,"hands")+". No ocultar el estampado ni modificar el calce."+(face?" Cabeza: "+val(c,"head")+". Mirada: "+val(c,"gaze")+".":""));
  const frames:Record<string,string>={"Cuerpo completo":"A","Medio cuerpo":"B","Solo prenda":"C","Detalle del estampado":"D","Detalle del escote":"E","Detalle de confección":kid?"E":"F"};
  let frame=c.frame===PERSONAL?(c.frameCustom?.trim()||"Encuadre comercial equilibrado, sin cortar partes importantes de la prenda."):selectOption(source(9,10),frames[c.frame??""]??"B");
  if(c.frame==="Detalle de confección")frame="Fotografía de acercamiento a la zona seleccionada: "+val(c,"detail")+". Reproducir puntadas, grosor del tejido y terminaciones originales; no inventar macrotexturas.";
  if(c.frame!==PERSONAL)frame=stripLines(frame,/(^- Sonrisa\.$)|(^- Rostro\.$)|(^- Estampado completo\.$)/i);
  if(rearVisible(c)&&c.frame!==PERSONAL)frame=stripLines(frame,/ancho frontal|rostro|escote|cuello de la remera|diseño aplicado/i);
  add("ENCUADRE SELECCIONADO",c.frame+".\n\n"+frame+(buzo&&c.frame==="Solo prenda"?"\nMostrar las mangas largas completas, puños y pretina originales si existen.":""));
  const orientations:Record<string,string>={"Frontal":"Torso directamente hacia cámara.","Ligeramente girada":"Rotación corporal suave entre 5 y 10 grados.","Tres cuartos":"Rotación moderada para mostrar la caída lateral sin perder visibilidad de la prenda.","Perfil":"Vista lateral natural, conservar largo y calce.","Perfil con espalda visible":"Giro lateral hacia atrás suficiente para mostrar una parte real de la espalda de la prenda, sin composición doble.","Tres cuartos de espalda":"Giro posterior en tres cuartos, mostrando claramente la espalda y un lateral de la prenda.","Espalda":"Vista posterior natural, sin inventar detalles que no estén respaldados por la referencia."};
  add("ORIENTACIÓN DE LA MODELO",orientations[c.orientation??""]??orientations.Frontal!);
  if(rearVisible(c))add("VISTA TRASERA Y NITIDEZ", "Visibilidad posterior: "+rearViewFor(c.orientation??"")+". Nitidez: "+val(c,"rearFocus")+". Mantener la espalda visible de la prenda, costuras, caída y terminaciones enfocadas, sin desenfoque artificial ni textura inventada. "+(back?"Respetar fielmente la imagen posterior adjunta.":"No inventar estampados o detalles posteriores que no estén respaldados por las referencias.")+" Generar una sola fotografía desde la orientación posterior seleccionada, no un collage frontal y trasero.");
  raw(11,12,"TRANSFERENCIA EXACTA DE LA PRENDA",v=>stripLines(v,/^- Color\.$|^- Estampado completo\.$/i)+(buzo?"\n\nConservar además los puños, pretina, mangas largas y capucha únicamente cuando existan en la referencia.":""));
  raw(12,13,"CALCE Y MOLDERÍA",v=>v+"\n\nTalle: "+(show(c,"size")?val(c,"size"): "el correspondiente al maniquí invisible")+".");
  add("CUELLO Y TERMINACIONES",(show(c,"neck")?"Configuración solicitada: "+val(c,"neck")+". Respetar construcción y proporciones de la referencia.":"Conservar exactamente el cuello y sus terminaciones originales.")+(buzo?" Preservar puños, pretina y capucha si existen, sin inventar cordones, bolsillos ni piezas.":" Para escote en V de SAEL, mantener la V poco profunda, tira de 1 cm cuando corresponda y sin tapa costura inexistente. Para cuello redondo, conservar apertura, tira, uniones y elasticidad."));
  if(buzo) {
    add("MATERIAL TEXTIL — TEJIDO DE BUZO",(show(c,"fabric")?"Tejido seleccionado: "+val(c,"fabric")+".":"Reproducir exactamente el tejido del buzo del maniquí (frisa, rústico u otro según corresponda), sin asumir composición ni gramaje.")+" Respetar grosor, densidad, estructura, caída, elasticidad, superficie mate y volumen natural. No simular jersey fino de remera. Conservar el tejido de los puños y pretina si existen. No agregar texturas digitales, líneas blancas, microgrietas, fractales, fibras inventadas ni brillo plástico. Priorizar una superficie limpia, auténtica y físicamente coherente.");
  } else raw(13,15,"MATERIAL TEXTIL — JERSEY DE ALGODÓN",v=>v+"\n\n"+(show(c,"fabric")?"Hilado solicitado: "+val(c,"fabric")+".":"Conservar el hilado y gramaje originales."));
  raw(14,16,"COMPORTAMIENTO FÍSICO DEL TEJIDO");
  raw(15,17,"CONFECCIÓN Y COSTURAS");
  add("FIDELIDAD CROMÁTICA",show(c,"color")?"Cambiar únicamente el color base de la prenda a "+val(c,"color")+", sin modificar estampado, calce ni confección. Mantener matiz y saturación bajo iluminación neutra; conservar sombras naturales.":"Conservar exactamente el color original del maniquí invisible: matiz, saturación, luminosidad y temperatura. Solo permitir variaciones naturales de luz, sombra y volumen. No aplicar filtros ni dominantes cromáticas.");
  if(printed) {
    raw(17,19,"REPRODUCCIÓN EXACTA DEL ESTAMPADO",v=>(buzo?stripLines(v,/20 a 22 cm/):v).replace(/\n{3,}/g,"\n\n")+"\n\nAncho: "+(show(c,"printSize")?val(c,"printSize"):"según referencia original")+". Distancia al cuello: "+(show(c,"printDistance")?val(c,"printDistance"):"según referencia original")+". Si es lisa, mantenerla lisa.");
    if(printRef)raw(18,20,"ARCHIVO GRÁFICO ORIGINAL");
    raw(19,21,"INTEGRACIÓN FÍSICA DEL ESTAMPADO");
    raw(20,22,"ILUMINACIÓN Y SOMBRAS DEL ESTAMPADO");
    if(c.technique==="Vinilo textil")add("ACABADO DEL ESTAMPADO","Reproducir vinilo textil fino, flexible y correctamente adherido, respetando el acabado original. Sin efecto sticker, brillos excesivos, bordes levantados ni iluminación independiente.");
    else raw(21,23,"ACABADO FÍSICO DEL ESTAMPADO",v=>v+"\n\nTécnica: "+(show(c,"technique")?val(c,"technique"):"según referencia original")+".");
  } else add("PRENDA LISA","Mantener la prenda lisa, sin incorporar estampados, textos, logotipos ni diseños.");
  if(jeanVisible)raw(22,24,"DENIM DE ALGODÓN REAL",v=>v.replace(/azul índigo medio/gi,val(c,"jeanColor")).replace(/corte recto(?:, tiro medio o alto)?(?: y calce natural)?/gi,"corte "+val(c,"jeanCut")+", calce natural").replace(/Azul índigo medio\./g,val(c,"jeanColor")+".")+"\n\nCorte elegido: "+val(c,"jeanCut")+". Color elegido: "+val(c,"jeanColor")+".");
  if(c.frame==="Cuerpo completo")add("CALZADO",val(c,"shoes")+", de proporciones y confección naturales, sin logotipos; apropiado a la edad y estilo de la modelo.");
  if(!kid)add("ACCESORIOS",val(c,"accessories")+". No ocultar el escote, el estampado ni las terminaciones, ni incorporar logotipos.");
  const focus=val(c,"backgroundFocus");
  const focusText=focus==="Fondo nítido, sin desenfoque"?"Mantener el escenario nítido y reconocible, sin difuminado ni bokeh artificial.":focus==="Todo en foco (modelo y escenario)"?"Utilizar profundidad de campo amplia: modelo, prenda y fondo reconocibles y nítidos, sin difuminado ni bokeh.":focus==="Fondo desenfocado tipo bokeh"?"Desenfoque óptico natural del fondo, sin afectar la nitidez de la prenda.":focus==="Fondo ligeramente desenfocado"?"Fondo ligeramente desenfocado de manera óptica y natural.":focus+".";
  add("ESCENARIO Y AMBIENTACIÓN",val(c,"background")+". Respetar la ubicación elegida; crear un escenario visualmente coherente con ella, sin imponer un interior de estudio si se solicita otra ambientación. "+focusText+" "+(c.pose==="Sentada"?"Integrar "+val(c,"seat")+". ":"")+"No incorporar elementos que distraigan del producto.");
  add("FOTOGRAFÍA PROFESIONAL","Estética óptica de "+val(c,"camera")+", objetivo "+val(c,"lens")+", f/5.6, ISO 100, 1/160 s como referencia. Adaptar distancia focal, altura de cámara y enfoque al encuadre y la postura; mantener proporciones naturales y profundidad de campo acorde a la nitidez elegida del fondo; ajustar apertura y distancia si se necesita mantener toda la escena en foco. Alta resolución sin microtexturas inventadas ni enfoque agresivo.");
  add("ILUMINACIÓN PROFESIONAL",val(c,"light")+". Luz amplia con relleno moderado, exposición y contraste equilibrados, balance de blancos neutro. Mantener continuidad física entre tejido, piel, denim, estampado y escenario. Evitar sobreexposición, dominantes amarillas, filtros cálidos y sombras incompatibles.");
  raw(27,30,"ACABADO FOTOGRÁFICO",v=>face?(c.expression==="Sonrisa amplia mostrando los dientes"?v:stripLines(v,/sonrisa|dentadura/i)):stripLines(v,/piel|cabello|sonrisa|dentadura/i));
  raw(28,31,"REGLA MAESTRA DE REALISMO TEXTIL Y ÓPTICO",v=>buzo?v.replace(/algodón jersey/gi,"tejido del buzo"):v);
  raw(29,32,"RESTRICCIONES NEGATIVAS GENERALES",v=>printed?v: v.replace(/\*\*ESTAMPADO:\*\*[\s\S]*?(?=\*\*FOTOGRAFÍA:\*\*)/,""));
  add("CUMPLIMIENTO DE LA CONFIGURACIÓN","La postura, encuadre, peinado, orientación, escenario y nitidez elegidos son requisitos obligatorios. "+(c.frame==="Cuerpo completo"?"Mostrar la totalidad de la cabeza, piernas y calzado con margen arriba y abajo; no recortar los pies. ":"")+(kid?"No añadir aros, pulseras ni otros accesorios que no se hayan solicitado. ":"")+"No levantar ni introducir la prenda en el pantalón. Conservar el producto y la identidad según las referencias.");
  add("ORDEN DE PRIORIDADES","1. Fidelidad a la prenda de referencia, salvo modificaciones explícitas seleccionadas.\n2. "+(printed?"Reproducción e integración física exactas del estampado.":"Mantener la prenda lisa.")+"\n3. Realismo humano y anatómico apropiado a la edad.\n4. Tejidos auténticos, sin texturas inventadas.\n5. Postura, orientación, encuadre y opciones seleccionadas.\n6. Calidad fotográfica y escenario. Nunca sacrificar la fidelidad del producto para mejorar artificialmente la estética.");
  add("VERIFICACIÓN FINAL OBLIGATORIA","Comparar el resultado con la referencia: color, moldería, calce, mangas, cuello, costuras y terminaciones. Verificar "+(printed?"contenido, proporciones, posición, pliegues y luces del estampado; ausencia de efecto sticker.":"que la prenda permanezca lisa.")+" Verificar textura mate y natural sin telarañas, líneas blancas, grietas ni filtros agresivos. "+(face?"Verificar rostro, expresión, anatomía e identidad correspondientes a la modelo. ":"")+"Confirmar postura, orientación, encuadre, iluminación y formato seleccionados.");
  if(c.extra?.trim())add("INDICACIONES ADICIONALES",c.extra.trim()+"\nAplicar estas indicaciones junto con la configuración elegida, manteniendo la categoría de edad, fidelidad del producto y las referencias seleccionadas.");
  add("RESULTADO FINAL","Una única fotografía comercial premium de "+person+" vistiendo "+garmentArticle+" de referencia. "+val(c,"format")+", "+val(c,"resolution")+". Sin collage, bordes, marcas de agua, textos añadidos ni composiciones independientes. No inventar detalles no respaldados por las referencias.");
  return out;
}
export function renderMaster(category: CategoryId, sections: readonly Section[]): string {
  return "# SAEL "+(isKids(category)?"KIDS":"MUJER")+" | PROMPT MAESTRO V5.0 DINÁMICO\n## "+(isSweatshirt(category)?"BUZOS":"REMERAS")+" — FOTOGRAFÍA COMERCIAL FOTORREALISTA\n\n"+sections.map((s,i)=>"## "+String(i+1).padStart(2,"0")+". "+s.title+"\n\n"+s.body).join("\n\n");
}
