"use client";

import { useEffect, useState } from "react";
import styles from "./dashboard.module.css";

const slides = [
  ["Nunca te", "rindas", "cumbre"],
  ["Sé", "valiente", "ola"],
  ["Esforzate", "un poco más", "bosque"],
  ["Sé", "constante", "dunas"],
  ["Confiá", "en vos", "nevado"],
  ["Animate a", "soñar en grande", "aurora"],
  ["Cada paso", "cuenta", "globo"],
  ["Volvé a", "intentarlo", "cascada"],
  ["Celebrá", "cada avance", "cumbre"],
  ["Tené paciencia", "con vos", "nevado"],
  ["Hacé que", "hoy cuente", "dunas"],
  ["Recordá por qué", "empezaste", "aurora"],
  ["Avanzá", "a tu ritmo", "dunas"],
  ["Tu esfuerzo", "deja huella", "cumbre"],
  ["Respirá y", "seguí adelante", "cascada"],
  ["Elegí", "atreverte", "globo"],
  ["Date tiempo", "para crecer", "nevado"],
  ["Creé en lo que", "estás creando", "aurora"],
  ["Hoy podés", "empezar de nuevo", "bosque"],
  ["Llegaste lejos.", "Seguí.", "ola"],
] as const;

const intervalMs = 10_000;

export function MotivationCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [lead, emphasis, scene] = slides[index] ?? slides[0];

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => setIndex(i => (i + 1) % slides.length), intervalMs);
    return () => window.clearTimeout(timer);
  }, [index, paused]);

  return (
    <section className={styles.motivation} aria-label="Frases motivadoras" aria-roledescription="carrusel">
      <div key={index} className={styles.scene} style={{ backgroundImage: "url(/dashboard/" + scene + ".webp)" }}>
        <p className={styles.quote}>{lead} <em>{emphasis}</em></p>
      </div>
      <div className={styles.controls}>
        <span>{String(index + 1).padStart(2, "0")} / {slides.length}</span>
        <button type="button" aria-label="Frase anterior" onClick={() => setIndex(i => (i + slides.length - 1) % slides.length)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
        </button>
        <button type="button" aria-label={paused ? "Reanudar frases" : "Pausar frases"} onClick={() => setPaused(value => !value)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={paused ? "M7 5v14l11-7Z" : "M9 6v12m6-12v12"} /></svg>
        </button>
        <button type="button" aria-label="Frase siguiente" onClick={() => setIndex(i => (i + 1) % slides.length)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
        </button>
      </div>
    </section>
  );
}
