"use client";

import { useEffect, useMemo, useState } from "react";
import { categories, emptyPrompts, splitPrompt, replaceBlock, type CategoryId, type PromptTexts } from "./prompts.model";
import styles from "./prompts.module.css";

type Mode = "full" | "sections";
const prefix = "sael:prompts:v1:";
function key(userId: string, category: CategoryId) { return prefix + userId + ":" + category; }

export function PromptsEditor({ userId }: { userId: string }) {
  const [selected, setSelected] = useState<CategoryId>("buzos-nina");
  const [drafts, setDrafts] = useState<PromptTexts>(emptyPrompts);
  const [saved, setSaved] = useState<PromptTexts>(emptyPrompts);
  const [mode, setMode] = useState<Mode>("full");
  const [ready, setReady] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const values = emptyPrompts();
    try {
      for (const category of categories) values[category.id] = localStorage.getItem(key(userId, category.id)) ?? "";
      setDrafts(values); setSaved(values);
    } catch {
      setFailed(true); setFeedback("No se pudo acceder al almacenamiento del navegador.");
    }
    setReady(true);
  }, [userId]);
  const text = drafts[selected];
  const blocks = useMemo(() => splitPrompt(text), [text]);
  const dirty = text !== saved[selected];
  const anyDirty = categories.some(category => drafts[category.id] !== saved[category.id]);
  useEffect(() => {
    if (!anyDirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [anyDirty]);
  function update(value: string) {
    setDrafts(current => ({ ...current, [selected]: value }));
    setFeedback("");
  }
  function save() {
    try {
      localStorage.setItem(key(userId, selected), text);
      setSaved(current => ({ ...current, [selected]: text }));
      setFailed(false); setFeedback("Prompt guardado en este navegador.");
    } catch {
      setFailed(true); setFeedback("No se pudo guardar. Copiá el texto para conservarlo.");
    }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(text); setFailed(false); setFeedback("Prompt completo copiado."); }
    catch { setFailed(true); setFeedback("No se pudo copiar automáticamente. Seleccioná el texto completo y copialo."); }
  }
  const category = categories.find(item => item.id === selected)!;
  const numbered = blocks.filter(block => block.number !== null).length;

  return <div className={styles.page}>
    <header className={styles.heading}>
      <span className={styles.eyebrow}>SAEL · HERRAMIENTAS</span>
      <h2>Prompts</h2>
      <p>Organizá y editá tus textos por prenda y público.</p>
    </header>
    <nav className={styles.categories} aria-label="Categorías de prompts">
      {(["Buzos", "Remeras"] as const).map(garment => <section key={garment} className={styles.category}>
        <h3>{garment}</h3>
        <div className={styles.audiences}>
          {categories.filter(item => item.garment === garment).map(item => <button key={item.id} type="button" aria-pressed={item.id === selected} onClick={() => { setSelected(item.id); setFeedback(""); }} disabled={!ready}>
            {item.audience}{drafts[item.id] !== saved[item.id] ? <span className={styles.unsavedDot} aria-label="Cambios sin guardar" /> : null}
          </button>)}
        </div>
      </section>)}
    </nav>
    <section className={styles.editor}>
      <div className={styles.editorHeading}>
        <div><h3>{category.garment} · {category.audience}</h3><p>{numbered} {numbered === 1 ? "apartado numerado" : "apartados numerados"} · {text.length.toLocaleString("es-AR")} caracteres{dirty ? " · Sin guardar" : ""}</p></div>
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} disabled={!ready || !text} onClick={() => void copy()}>Copiar completo</button>
          <button type="button" className={styles.primary} disabled={!ready || !dirty} onClick={save}>Guardar</button>
        </div>
      </div>
      <div className={styles.modes} aria-label="Modo de edición">
        <button type="button" aria-pressed={mode === "full"} onClick={() => setMode("full")}>Texto completo</button>
        <button type="button" aria-pressed={mode === "sections"} onClick={() => setMode("sections")}>Por apartados</button>
      </div>
      {!ready ? <div className={styles.loading} role="status">Cargando prompts…</div> :
        mode === "full" ? <textarea className={styles.fullText} aria-label="Prompt completo" value={text} onChange={event => update(event.target.value)} placeholder={"Pegá tu prompt completo acá.\n\n1. Objetivo\n2. Modelo\n3. Prenda\n4. Estampado"} spellCheck={false} /> :
        !text ? <div className={styles.empty}>Pegá primero el prompt en «Texto completo» para detectar sus apartados.</div> :
        <div className={styles.split}>
          <nav className={styles.index} aria-label="Índice del prompt">
            {blocks.map((block, index) => <a key={index} href={"#prompt-block-" + index}><span>{block.number ?? "—"}</span>{block.heading || (block.number ? "Apartado " + block.number : "Texto")}</a>)}
          </nav>
          <div className={styles.blocks}>
            {blocks.map((block, index) => <section key={index} id={"prompt-block-" + index} className={styles.block}>
              <h4>{block.number !== null ? <span className={styles.number}>{block.number}</span> : null}{block.heading || (block.number ? "Apartado " + block.number : "Texto")}</h4>
              <textarea aria-label={block.number ? "Editar apartado " + block.number : "Editar " + block.heading} value={block.text} rows={Math.max(4, Math.min(16, block.text.split("\n").length + Math.ceil(block.text.length / 110)))} spellCheck={false} onChange={event => update(replaceBlock(text, block, event.target.value))} />
            </section>)}
          </div>
        </div>}
      <div className={styles.footer}>
        <small>Guardado local en este navegador. Los textos no se sincronizan entre dispositivos.</small>
        {feedback ? <span role="status" className={failed ? styles.error : styles.success}>{feedback}</span> : null}
      </div>
    </section>
  </div>;
}
