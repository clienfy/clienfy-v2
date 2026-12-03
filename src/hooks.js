import { useState, useEffect, useRef, useCallback } from "react";
import { fbAuth, fbDB } from "./lib/firebase";
import { D_COMPANY, D_TEMPLATE } from "./lib/utils";
import { toast } from "./components/ui";

export const useAuth = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => fbAuth.onChange((u) => { setUser(u); setLoading(false); }), []);
  return { user, loading };
};

const COLLECTIONS = ["clients", "products", "invoices", "quotes"];

const loadCompanyData = async (companyId) => {
  const [company, template, categoriesDoc, trashDoc, tplDoc, ...lists] = await Promise.all([
    fbDB.getMeta(companyId, "config"),
    fbDB.getMeta(companyId, "template"),
    fbDB.getMeta(companyId, "categories"),
    fbDB.getMeta(companyId, "trash").catch(() => null),
    fbDB.getMeta(companyId, "quoteTemplates").catch(() => null),
    ...COLLECTIONS.map((c) => fbDB.getCollection(companyId, c)),
  ]);
  const data = {
    company: company || { ...D_COMPANY },
    template: template || { ...D_TEMPLATE },
    categories: categoriesDoc?.list || [],
    trash: trashDoc?.list || [],
    qtemplates: tplDoc?.list || [],
  };
  COLLECTIONS.forEach((c, i) => (data[c] = lists[i]));
  return data;
};

/**
 * Datos de la empresa + guardado incremental con debounce.
 * - Solo se escriben en Firestore los documentos que cambian.
 * - Los cambios pendientes se envían al cerrar/ocultar la pestaña.
 */
export const useCompanyData = (companyId) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(0);
  const saved = useRef({});     // última versión confirmada en Firestore
  const dirty = useRef({});     // cambios pendientes por clave
  const timers = useRef({});

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;
    setData(null); setError(null);
    loadCompanyData(companyId)
      .then((d) => { if (!cancelled) { saved.current = { ...d }; setData(d); } })
      .catch((e) => { console.error(e); if (!cancelled) setError(e); });
    return () => { cancelled = true; };
  }, [companyId]);

  const flush = useCallback(async (key) => {
    clearTimeout(timers.current[key]);
    if (!(key in dirty.current)) return;
    const value = dirty.current[key];
    try {
      if (key === "company") await fbDB.setMeta(companyId, "config", value);
      else if (key === "template") await fbDB.setMeta(companyId, "template", value);
      else if (key === "categories") await fbDB.setMeta(companyId, "categories", { list: value });
      else if (key === "trash") await fbDB.setMeta(companyId, "trash", { list: value });
      else if (key === "qtemplates") await fbDB.setMeta(companyId, "quoteTemplates", { list: value });
      else await fbDB.syncCollection(companyId, key, saved.current[key] || [], value);
      saved.current[key] = value;
      if (dirty.current[key] === value) delete dirty.current[key];
    } catch (e) {
      console.error("Clienfy: error al guardar", key, e);
      toast("No se pudo guardar. Reintentando…", "err");
      timers.current[key] = setTimeout(() => flush(key), 5000);
    }
    setPending(Object.keys(dirty.current).length);
  }, [companyId]);

  const persist = useCallback((key, value) => {
    if (!companyId) return;
    dirty.current[key] = value;
    setPending(Object.keys(dirty.current).length);
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => flush(key), 700);
  }, [companyId, flush]);

  // enviar lo pendiente al ocultar la pestaña o desmontar
  useEffect(() => {
    const flushAll = () => Object.keys(dirty.current).forEach(flush);
    const onHide = () => document.visibilityState === "hidden" && flushAll();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushAll);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushAll);
      flushAll();
    };
  }, [flush]);

  return { data, setData, persist, syncing: pending > 0, error };
};
