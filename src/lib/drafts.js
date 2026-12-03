// ═══════════════════════════════════════════════════════════════
// Autoguardado de borradores (localStorage, por empresa).
// Cada formulario abierto se guarda solo mientras escribes; si cierras
// el modal, recargas o se cierra el navegador, el borrador sigue ahí
// hasta que lo guardes de verdad o lo descartes (caduca a los 30 días).
// ═══════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from "react";

let scope = "anon";
export const setDraftScope = (id) => { scope = id || "anon"; };
const prefix = () => `clienfy-draft:${scope}:`;
const emit = () => window.dispatchEvent(new Event("clienfy-drafts"));
const TTL = 30 * 864e5;

export const clearDraft = (key) => {
  if (!key) return;
  try { localStorage.removeItem(prefix() + key); } catch { /* ignore */ }
  emit();
};

export const listDrafts = (kind) => {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(prefix() + kind + ":")) continue;
      try {
        const d = JSON.parse(localStorage.getItem(k));
        if (!d || Date.now() - d.savedAt > TTL) { localStorage.removeItem(k); continue; }
        out.push({ key: k.slice(prefix().length), ...d });
      } catch { localStorage.removeItem(k); }
    }
  } catch { /* ignore */ }
  return out.sort((a, b) => b.savedAt - a.savedAt);
};

export const useDrafts = (kind) => {
  const [list, setList] = useState(() => listDrafts(kind));
  useEffect(() => {
    const h = () => setList(listDrafts(kind));
    h();
    window.addEventListener("clienfy-drafts", h);
    return () => window.removeEventListener("clienfy-drafts", h);
  }, [kind]);
  return list;
};

/** Guarda `value` bajo `key` (debounce 350 ms). key=null → inactivo. Devuelve la hora del último guardado. */
export const useDraft = (key, value, meaningful = true) => {
  const [savedAt, setSavedAt] = useState(null);
  const latest = useRef({});
  latest.current = { key, value, meaningful };
  const write = () => {
    const { key: k, value: v, meaningful: m } = latest.current;
    if (!k || !m) return;
    try {
      const at = Date.now();
      localStorage.setItem(prefix() + k, JSON.stringify({ value: v, savedAt: at }));
      setSavedAt(at); emit();
    } catch { /* cuota o modo privado */ }
  };
  const sig = JSON.stringify(value);
  useEffect(() => {
    if (!key || !meaningful) { setSavedAt(null); return; }
    const t = setTimeout(write, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, sig, meaningful]);
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") write(); };
    window.addEventListener("pagehide", write);
    document.addEventListener("visibilitychange", onHide);
    return () => { window.removeEventListener("pagehide", write); document.removeEventListener("visibilitychange", onHide); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return savedAt;
};
