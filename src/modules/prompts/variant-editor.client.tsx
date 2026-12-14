"use client";
import {useEffect,useMemo,useState} from "react";
import {buildVariant,initialVariant,normalizeVariant,variantFields,CUSTOM,type VariantConfig} from "./variant-config";
import styles from "./prompts.module.css";

export function VariantEditor({userId}:{userId:string}){
  const key="sael:variant-prompt:v1:"+userId;
  const [config,setConfig]=useState<VariantConfig>(initialVariant);
  const [edited,setEdited]=useState<string|null>(null);
  const [ready,setReady]=useState(false);
  const [feedback,setFeedback]=useState("");
  const [failed,setFailed]=useState(false);
  const [copied,setCopied]=useState(0);
  useEffect(()=>{if(!copied)return;const timeout=window.setTimeout(()=>setCopied(0),3500);return ()=>window.clearTimeout(timeout);},[copied]);
  useEffect(()=>{
    try{const raw=localStorage.getItem(key);if(raw){const saved=JSON.parse(raw);setConfig(normalizeVariant(saved.config));setEdited(typeof saved.edited==="string"?saved.edited:null);}}
    catch{setFeedback("No se pudo recuperar la configuración.");setFailed(true);}
    setReady(true);
  },[key]);
  const generated=useMemo(()=>buildVariant(config),[config]);
  const text=edited??generated;
  const [copiedText,setCopiedText]=useState<string|null>(null);
  const showCopied=!!copied&&copiedText===text;
  function change(k:string,v:string){
    if(edited!==null&&!window.confirm("Cambiar una opción regenerará el texto editado. ¿Continuar?"))return;
    setConfig(old=>normalizeVariant({...old,[k]:v}));setEdited(null);setFeedback("");
  }
  async function copy(){
    setCopied(0);
    try{await navigator.clipboard.writeText(text);setFeedback("");setFailed(false);setCopiedText(text);setCopied(n=>n+1);}
    catch{setFeedback("No se pudo copiar. Seleccioná el texto y copialo manualmente.");setFailed(true);}
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify({config,edited}));setFeedback("Variante guardada en este navegador.");setFailed(false);}
    catch{setFeedback("No se pudo guardar.");setFailed(true);}
  }
  return <section className={styles.editor}>
    <div className={styles.editorHeading}><div><h3>Cambiar pose / crear variante</h3><p>Misma modelo, misma prenda y estampado. Cambiá solo lo que necesites.</p></div></div>
    <p className={styles.variantHint}>Pegá este prompt en el mismo chat de ChatGPT donde generaste la imagen base. No hace falta volver a adjuntarla si sigue disponible en esa conversación. Si abrís otro chat, adjuntá la imagen base.</p>
    {!ready?<div className={styles.loading}>Cargando configuración…</div>:<>
      <div className={styles.masterFields}>{variantFields.map(field=><div className={styles.masterField} key={field.key}>
        <label htmlFor={"variant-"+field.key}>{field.label}</label>
        <select id={"variant-"+field.key} value={config[field.key]} onChange={e=>change(field.key,e.target.value)}>{field.options.map(v=><option key={v} value={v}>{v}</option>)}</select>
        {config[field.key]===CUSTOM?<input aria-label={field.label+" personalizada"} value={config[field.key+"Custom"]??""} placeholder={field.key==="scene"?"Ej.: Marte, una cafetería…":field.key==="color"?"Ej.: azul petróleo #145A66":"Escribí tu propia opción"} onChange={e=>change(field.key+"Custom",e.target.value)}/>:null}
      </div>)}</div>
      <label className={styles.masterField}><span>Indicaciones adicionales (opcional)</span><textarea rows={3} value={config.extra??""} onChange={e=>change("extra",e.target.value)} placeholder="Ej.: caminar por la plaza, viento suave, árboles visibles al fondo…"/></label>
      <div className={styles.variantOutput}>
        <div className={styles.editorHeading}><h3>Prompt corto</h3><span className={styles.variantCount}>{text.length.toLocaleString("es-AR")} caracteres</span></div>
        <textarea aria-label="Prompt corto editable" rows={10} value={text} spellCheck={false} onChange={e=>{setEdited(e.target.value);setFeedback("");}}/>
        <div className={styles.actions}><button type="button" className={styles.primary} disabled={!text.trim()} onClick={()=>void copy()}>{showCopied?"✓ Copiado":"Copiar prompt"}</button><button type="button" className={styles.secondary} onClick={save}>Guardar</button>{edited!==null?<button type="button" className={styles.secondary} onClick={()=>{setEdited(null);setFeedback("");}}>Regenerar texto</button>:null}<button type="button" className={styles.secondary} onClick={()=>{if(edited!==null&&!window.confirm("¿Descartar el texto editado y reiniciar?"))return;setConfig(initialVariant());setEdited(null);setFeedback("");}}>Restablecer</button></div>
      </div>
      {showCopied?<div role="status" className={styles.copySuccess}>✓ Has copiado el nuevo prompt.</div>:null}
      {feedback?<span role="status" className={failed?styles.error:styles.success}>{feedback}</span>:null}
    </>}
  </section>
}
