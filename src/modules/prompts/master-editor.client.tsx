"use client";
import { useEffect,useMemo,useState } from "react";
import { categories, type CategoryId, splitPrompt, replaceBlock } from "./prompts.model";
import { buildMaster, renderMaster, defaultConfig, normalizeConfig, fieldGroups, changeConfig, rearVisible, type Config, type Field } from "./master-config";
import { VariantEditor } from "./variant-editor.client";
import { PromptsEditor } from "./prompts-editor.client";
import styles from "./prompts.module.css";

type Draft={ config:Config; edited:string|null };
type Drafts=Record<CategoryId,Draft>;
function initial():Drafts {return Object.fromEntries(categories.map(c=>[c.id,{config:defaultConfig(c.id),edited:null}])) as Drafts}
const storageKey=(id:string)=>"sael:master-prompts:v1:"+id;
function FieldControl({field,config,change}:{field:Field;config:Config;change:(key:string,value:string)=>void}){
  const value=config[field.key]??"";
  return <label className={styles.masterField}><span>{field.label}</span>
    {field.options.length?<select value={value} onChange={e=>change(field.key,e.target.value)}>{field.options.map(option=><option key={option} value={option}>{option}</option>)}</select>:<textarea rows={3} value={value} onChange={e=>change(field.key,e.target.value)} placeholder="Escribí la descripción"/>}
    {field.custom&&value==="Personalizado"?<input aria-label={field.label+" personalizado"} value={config[field.key+"Custom"]??""} onChange={e=>change(field.key+"Custom",e.target.value)} placeholder={field.key==="background"?"Ej.: parque, Marte, terraza…":field.key==="age"?"Edad en años":"Escribí tu propia opción"}/>:null}
  </label>
}
export function MasterPromptWorkspace({userId}:{userId:string}){
  const [tab,setTab]=useState<"master"|"variant"|"legacy">("master");
  return <div className={styles.page}>
    <header className={styles.heading}><h2>Prompts de fotografía</h2><p>Creá la primera foto o prepará una nueva variante.</p></header>
    <nav className={styles.workflowTabs} aria-label="Modo de fotografía"><button type="button" aria-pressed={tab==="master"} onClick={()=>setTab("master")}>Crear imagen base</button><button type="button" aria-pressed={tab==="variant"} onClick={()=>setTab("variant")}>Cambiar pose</button><button type="button" aria-pressed={tab==="legacy"} onClick={()=>setTab("legacy")}>Mis textos</button></nav>
    <div hidden={tab!=="master"}><MasterEditor userId={userId}/></div>
    <div hidden={tab!=="variant"}><VariantEditor userId={userId}/></div>
    <div hidden={tab!=="legacy"}><PromptsEditor userId={userId}/></div>
  </div>
}
function MasterEditor({userId}:{userId:string}){
  const [category,setCategory]=useState<CategoryId>("remeras-nina");
  const [drafts,setDrafts]=useState<Drafts>(initial);
  const [ready,setReady]=useState(false);
  const [mode,setMode]=useState<"config"|"full"|"sections">("config");
  const [message,setMessage]=useState("");
  const [failed,setFailed]=useState(false);
  const [copied,setCopied]=useState(0);
  useEffect(()=>{if(!copied)return;const timeout=window.setTimeout(()=>setCopied(0),3500);return ()=>window.clearTimeout(timeout);},[copied]);
  useEffect(()=>{
    const next=initial();
    try{
      const raw=localStorage.getItem(storageKey(userId));
      if(raw){const saved=JSON.parse(raw) as Partial<Drafts>; for(const item of categories){const draft=saved[item.id];if(draft)next[item.id]={config:normalizeConfig(item.id,draft.config),edited:typeof draft.edited==="string"?draft.edited:null};}}
    }catch{setMessage("No se pudo leer la configuración guardada.");setFailed(true);}
    setDrafts(next);setReady(true);
  },[userId]);
  const current=drafts[category];
  const {config,edited}=current;
  const generated=useMemo(()=>renderMaster(category,buildMaster(category,config)),[category,config]);
  const text=edited??generated;
  const [copiedText,setCopiedText]=useState<string|null>(null);
  const showCopied=!!copied&&copiedText===text;
  const blocks=useMemo(()=>splitPrompt(text),[text]);
  const groups=useMemo(()=>fieldGroups(category,config),[category,config]);
  function update(key:string,value:string){
    if(edited!==null&&!window.confirm("Cambiar esta opción regenerará el prompt y reemplazará las ediciones manuales de esta categoría. ¿Continuar?"))return;
    setDrafts(old=>({...old,[category]:{config:changeConfig(category,old[category].config,key,value),edited:null}}));setMessage("");
  }
  function edit(value:string){setDrafts(old=>({...old,[category]:{...old[category],edited:value}}));setMessage("");}
  function reset(){if(edited!==null&&!window.confirm("¿Restaurar el texto generado y descartar los cambios manuales?"))return;setDrafts(old=>({...old,[category]:{...old[category],edited:null}}));setMessage("Texto regenerado.");}
  function save(){try{localStorage.setItem(storageKey(userId),JSON.stringify(drafts));setMessage("Configuración y textos guardados en este navegador.");setFailed(false);}catch{setMessage("No se pudo guardar. Copiá el prompt para conservarlo.");setFailed(true);}}
  async function copy(){setCopied(0);try{await navigator.clipboard.writeText(text);setMessage("");setFailed(false);setCopiedText(text);setCopied(n=>n+1);}catch{setMode("full");setMessage("No se pudo copiar automáticamente. Seleccioná el texto y copialo.");setFailed(true);}}
  const currentCategory=categories.find(item=>item.id===category)!;
  const refs=[(config.primaryRef??"Maniquí invisible")+" (obligatoria)",...(config.printRef==="Sí"?["Estampado original"]:[]),...(config.modelRef==="Sí"&&config.primaryRef!=="Modelo vistiendo la prenda"?["Modelo de referencia"]:[]),...(rearVisible(config)&&config.backRef==="Sí"?["Vista posterior de la prenda"]:[])];
  return <div className={styles.page}>
    <header className={styles.heading}><span className={styles.eyebrow}>SAEL · HERRAMIENTAS</span><h2>Crear imagen base</h2><p>Usá el prompt maestro completo para la primera fotografía del producto.</p></header>
    <nav className={styles.categories} aria-label="Categorías">
      {(["Buzos","Remeras"] as const).map(garment=><section className={styles.category} key={garment}><h3>{garment}</h3><div className={styles.audiences}>{categories.filter(item=>item.garment===garment).map(item=><button key={item.id} type="button" disabled={!ready} aria-pressed={category===item.id} onClick={()=>{setCategory(item.id);setMode("config");setMessage("");}}>{item.audience}</button>)}</div></section>)}
    </nav>
    <section className={styles.editor}>
      <div className={styles.editorHeading}><div><h3>{currentCategory.garment} · {currentCategory.audience}</h3><p>{blocks.filter(b=>b.number!==null).length} apartados · {text.length.toLocaleString("es-AR")} caracteres{edited!==null?" · Editado manualmente":""}</p></div><div className={styles.actions}><button type="button" className={styles.secondary} disabled={!ready} onClick={save}>Guardar</button><button type="button" className={styles.primary} disabled={!ready||!text} onClick={()=>void copy()}>{showCopied?"✓ Copiado":"Copiar prompt completo"}</button></div></div>
      {showCopied?<div role="status" className={styles.copySuccess}>✓ Has copiado el nuevo prompt.</div>:null}
      <div className={styles.modes}><button type="button" aria-pressed={mode==="config"} onClick={()=>setMode("config")}>Configuración</button><button type="button" aria-pressed={mode==="full"} onClick={()=>setMode("full")}>Ver prompt completo</button><button type="button" aria-pressed={mode==="sections"} onClick={()=>setMode("sections")}>Editar por apartados</button></div>
      {!ready?<div className={styles.loading}>Cargando configuración…</div>:mode==="config"?<>
        {edited!==null?<div className={styles.masterNotice}>El prompt tiene cambios manuales. Cambiar un select requerirá confirmar la regeneración. <button type="button" className={styles.secondary} onClick={reset}>Restaurar texto generado</button></div>:null}
        <div className={styles.masterGroups}>{groups.map(group=><section key={group.title} className={styles.masterGroup}><h4>{group.title}</h4><div className={styles.masterFields}>{group.fields.map(field=><FieldControl key={field.key} field={field} config={config} change={update}/>)}</div></section>)}</div>
        <section className={styles.masterGroup}><h4>Indicaciones adicionales</h4><label className={styles.masterField}><span>Agregá cualquier detalle que no esté en los selects</span><textarea rows={4} value={config.extra??""} onChange={e=>update("extra",e.target.value)} placeholder="Ej.: que esté en Marte, viento suave en el cabello, árboles visibles al fondo…"/></label></section>
        <div className={styles.masterNotice}><strong>Adjuntá en ChatGPT, en este orden:</strong><ol>{refs.map(ref=><li key={ref}>{ref}</li>)}</ol>Las referencias no seleccionadas no se incluyen en el prompt.</div>
        <button className={styles.primary} type="button" onClick={()=>setMode("full")}>Ver prompt completo</button>
      </>:mode==="full"?<><textarea className={styles.fullText} aria-label="Prompt maestro completo" value={text} spellCheck={false} onChange={e=>edit(e.target.value)}/>{edited!==null?<button className={styles.secondary} type="button" onClick={reset}>Restaurar texto generado</button>:null}</>:
        <div className={styles.split}><nav className={styles.index} aria-label="Índice del prompt">{blocks.map((block,i)=><a key={i} href={"#master-block-"+i}><span>{block.number??"—"}</span>{block.heading||"Texto"}</a>)}</nav><div className={styles.blocks}>{blocks.map((block,i)=><section className={styles.block} id={"master-block-"+i} key={i}><h4>{block.number!==null?<span className={styles.number}>{block.number}</span>:null}{block.heading||"Texto"}</h4><textarea aria-label={"Editar "+(block.number??"introducción")} value={block.text} rows={Math.max(4,Math.min(16,block.text.split("\n").length+Math.ceil(block.text.length/110)))} spellCheck={false} onChange={e=>edit(replaceBlock(text,block,e.target.value))}/></section>)}</div></div>}
      <div className={styles.footer}><small>Guardado local en este navegador. No genera imágenes dentro de SAEL: copiá el prompt a ChatGPT.</small>{message?<span role="status" className={failed?styles.error:styles.success}>{message}</span>:null}</div>
    </section>
  </div>
}
