// CLIENFY © — CRM & Facturación multi-empresa
import { LOGO } from "./lib/utils";
import { useState, useRef, useEffect } from "react";
import { firebaseConfigured, fbAuth } from "./lib/firebase";
import { D_COMPANY, D_TEMPLATE } from "./lib/utils";
import { useAuth, useCompanyData, DEMO } from "./hooks";
import { IC, ToastHost, toast } from "./components/ui";
import { setDraftScope } from "./lib/drafts";
import { downloadJSON } from "./lib/csv";
import { saveSnapshot } from "./lib/snapshots";
import { planRestore } from "./lib/restore";
import { NAV } from "./components/nav";
import { SearchOverlay } from "./components/SearchOverlay";
import { AuthScreen } from "./screens/AuthScreen";
import { Dashboard } from "./pages/Dashboard";
import { Clients } from "./pages/Clients";
import { Products } from "./pages/Products";
import { Invoices } from "./pages/Invoices";
import { Quotes } from "./pages/Quotes";
import { Settings } from "./pages/Settings";
import { Iva } from "./pages/Iva";

const Splash = ({ text }) => (
  <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bg)" }}>
    <div style={{ textAlign: "center" }}>
      <img src={LOGO} alt="Clienfy" style={{ width: 64, height: 64, borderRadius: 18, objectFit: "cover", boxShadow: "var(--sh2)" }} />
      <div style={{ width: 120, height: 4, borderRadius: 2, background: "var(--bg3)", margin: "18px auto 10px", overflow: "hidden" }}>
        <div style={{ width: "40%", height: "100%", background: "var(--grad)", borderRadius: 2, animation: "load 1s ease-in-out infinite alternate" }} />
      </div>
      <div style={{ fontSize: 12, color: "var(--txt3)" }}>{text}</div>
      <style>{`@keyframes load{from{transform:translateX(-20%)}to{transform:translateX(200%)}}`}</style>
    </div>
  </div>
);

const MissingConfig = () => (
  <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
    <div className="card" style={{ maxWidth: 520 }}>
      <h2 style={{ marginBottom: 10 }}>Falta configurar Firebase</h2>
      <p style={{ color: "var(--txt2)", marginBottom: 14 }}>Copia <code>.env.example</code> a <code>.env.local</code>, rellena las claves de tu proyecto de Firebase y reinicia <code>npm run dev</code>.</p>
    </div>
  </div>
);

export default function App() {
  const { user, loading } = useAuth_();
  if (!firebaseConfigured && !DEMO) return <><MissingConfig /><ToastHost /></>;
  if (loading) return <Splash text="Cargando…" />;
  return <>{user ? <CompanyApp user={user} /> : <AuthScreen />}<ToastHost /></>;
}
// useAuth solo puede usar Firebase si está configurado
function useAuth_() { return firebaseConfigured || DEMO ? useAuth() : { user: null, loading: false }; } // eslint-disable-line react-hooks/rules-of-hooks

const MAIN_NAV = ["dashboard", "clients", "invoices", "quotes"];

function CompanyApp({ user }) {
  const { data, setData, persist, syncing, error } = useCompanyData(user.companyId);
  const [page, setPage] = useState("dashboard");
  const [dark, setDark] = useState(() => document.documentElement.getAttribute("data-theme") === "dark");
  const [searchQ, setSearchQ] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showNotif, setShowNotif] = useState(false);
  const [more, setMore] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const searchRef = useRef();
  setDraftScope(user.companyId);
  const unread = notifications.filter((n) => !n.read).length;

  const pushNotif = (text, icon = "🔔") =>
    setNotifications((p) => [{ id: `n${Date.now()}`, text, icon, read: false, time: new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) }, ...p].slice(0, 30));

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
    try { localStorage.setItem("clienfy-theme", dark ? "dark" : "light"); } catch { /* ignore */ }
  }, [dark]);

  useEffect(() => {
    if (!showSearch && !showNotif) return;
    const h = (e) => {
      if (!e.target.closest(".topbar-search-wrap")) { setShowSearch(false); setSearchQ(""); }
      if (!e.target.closest(".notif-wrap")) setShowNotif(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showSearch, showNotif]);

  // atajo ⌘/Ctrl+K para buscar
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setShowSearch(true); searchRef.current?.focus(); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  // copia automática diaria en este dispositivo (se hace al abrir, con los datos ya cargados)
  const dataReady = !!data;
  useEffect(() => { if (dataReady) saveSnapshot(user.companyId, data); }, [dataReady]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
      <div className="card" style={{ maxWidth: 480, textAlign: "center" }}>
        <h2 style={{ marginBottom: 8 }}>No se pudieron cargar tus datos</h2>
        <p style={{ color: "var(--txt2)", marginBottom: 16, fontSize: 13 }}>{error.code === "permission-denied" ? "Firestore ha denegado el acceso. Revisa las reglas de seguridad (firestore.rules)." : "Revisa tu conexión e inténtalo de nuevo."}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          <button className="btn btn-pri" onClick={() => location.reload()}>Reintentar</button>
          <button className="btn btn-sec" onClick={() => fbAuth.signOut()}>Cerrar sesión</button>
        </div>
      </div>
    </div>
  );
  if (!data) return <Splash text={`Cargando ${user.displayName}…`} />;

  const { clients, products, invoices, quotes, categories } = data;
  const company = data.company || D_COMPANY;
  const template = data.template || D_TEMPLATE;
  const resolve = (v, cur) => (typeof v === "function" ? v(cur) : v);
  const TRASHABLE = ["clients", "products", "invoices", "quotes"];
  const make = (key, cur, notify) => (v) => {
    const n = resolve(v, cur);
    notify?.(n, cur);
    // lo que desaparece de la lista va a la papelera (se puede recuperar 60 días)
    if (TRASHABLE.includes(key) && Array.isArray(cur)) {
      const ids = new Set(n.map((x) => x.id));
      const gone = cur.filter((x) => !ids.has(x.id));
      if (gone.length) {
        const now = Date.now(), limit = 60 * 864e5;
        const t = [...gone.map((item) => ({ tid: `t${now}${Math.random().toString(36).slice(2, 7)}`, kind: key, item, deletedAt: new Date(now).toISOString() })), ...(data.trash || [])]
          .filter((e) => now - new Date(e.deletedAt).getTime() < limit).slice(0, 150);
        setData((p) => ({ ...p, [key]: n, trash: t }));
        persist(key, n); persist("trash", t);
        return;
      }
    }
    setData((p) => ({ ...p, [key]: n }));
    persist(key, n);
  };
  const setCategories = make("categories", categories);
  const setClients = make("clients", clients, (n, c) => n.length > c.length && pushNotif(`Nuevo cliente: ${n[n.length - 1]?.name || ""}`, "👤"));
  const setProducts = make("products", products, (n, c) => n.length > c.length && pushNotif(`Nuevo producto: ${n[n.length - 1]?.name || ""}`, "📦"));
  const setQuotes = make("quotes", quotes, (n, c) => n.length > c.length && pushNotif(`Nuevo presupuesto: ${n[n.length - 1]?.number || ""}`, "📋"));
  const setInvoices = make("invoices", invoices, (n, c) => {
    if (n.length > c.length) return pushNotif(`Nueva factura: ${n[n.length - 1]?.number || ""}`, "🧾");
    const paid = n.find((inv) => inv.status === "paid" && c.find((x) => x.id === inv.id)?.status !== "paid");
    if (paid) pushNotif(`Factura ${paid.number} marcada como pagada`, "✅");
  });
  const trash = data.trash || [];
  const qtemplates = data.qtemplates || [];
  const setTrash = make("trash", trash);
  const setQtemplates = make("qtemplates", qtemplates);
  const setCompany = make("company", company);
  const setTemplate = make("template", template);
  const restoreFromBackup = (b, overwrite, withSettings) => {
    const { out, stats } = planRestore(data, b, overwrite);
    setClients(out.clients); setProducts(out.products); setInvoices(out.invoices); setQuotes(out.quotes);
    if (withSettings) {
      if (b.company) setCompany(b.company);
      if (b.template) setTemplate(b.template);
      if (Array.isArray(b.categories)) setCategories(b.categories);
    }
    return stats;
  };
  const restoreFromTrash = (t) => {
    const setter = { clients: setClients, products: setProducts, invoices: setInvoices, quotes: setQuotes }[t.kind];
    if (setter && !data[t.kind].some((x) => x.id === t.item.id)) setter((p) => [...p, t.item]);
    setTrash(trash.filter((x) => x.tid !== t.tid));
    toast("Recuperado ✔", "ok");
  };
  const backup = {
    companyId: user.companyId, data, trash,
    exportAll: () => downloadJSON(`clienfy-backup-${new Date().toISOString().slice(0, 10)}.json`, { exportedAt: new Date().toISOString(), ...data }),
    onRestore: restoreFromBackup, onRestoreTrash: restoreFromTrash,
    onPurge: (tid) => setTrash(trash.filter((x) => x.tid !== tid)), onEmptyTrash: () => setTrash([]),
  };
  const nav = (k) => { setPage(k); setShowSearch(false); setSearchQ(""); setMore(false); };
  const current = NAV.find((n) => n.k === page);

  return (
    <>
      {!online && <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999, background: "#b45309", color: "#fff", textAlign: "center", fontSize: 12, fontWeight: 600, padding: "5px 10px" }}>Sin conexión · puedes seguir trabajando, los cambios se guardarán al volver a tener internet</div>}
      <div className="app">
        <aside className="sidebar">
          <div className="sb-brand">
            <img src={LOGO} alt="Clienfy" />
            <div style={{ minWidth: 0 }}><div className="nm">Clienfy</div><div className="co">{company.name}</div></div>
          </div>
          <nav className="sb-nav" aria-label="Principal">
            <div className="sb-lbl">Menú</div>
            {NAV.map((item) => (
              <button key={item.k} className={`nav-btn${page === item.k ? " act" : ""}`} onClick={() => nav(item.k)} aria-current={page === item.k ? "page" : undefined}>
                <IC n={item.i} s={18} />{item.l}
              </button>
            ))}
          </nav>
          <div className="sb-user">
            <div className="n">{user.displayName || user.email}</div>
            <div className="e">{user.email}</div>
            <button onClick={() => fbAuth.signOut()} className="btn btn-sm sb-out"><IC n="x" s={13} />Cerrar sesión</button>
          </div>
        </aside>

        <main className="main">
          <div className="topbar">
            <div className="topbar-title">{current?.l}</div>
            <div className="topbar-search-wrap" style={{ flex: 1, display: "flex", justifyContent: "center", position: "relative", maxWidth: 420 }}>
              <div className="topbar-search" onClick={() => { setShowSearch(true); searchRef.current?.focus(); }}>
                <IC n="search" s={15} c="var(--txt3)" />
                <input ref={searchRef} value={searchQ} onChange={(e) => setSearchQ(e.target.value)} onFocus={() => setShowSearch(true)} placeholder="Buscar clientes, facturas…  (Ctrl+K)" aria-label="Buscar" />
                {searchQ && <button onClick={() => setSearchQ("")} aria-label="Limpiar" style={{ background: "none", color: "var(--txt3)", display: "flex" }}><IC n="x" s={13} /></button>}
              </div>
              {showSearch && <SearchOverlay q={searchQ} clients={clients} invoices={invoices} quotes={quotes} onNav={nav} onClose={() => { setShowSearch(false); setSearchQ(""); }} />}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
              <span className={`sync-dot hide-mobile${syncing ? "" : " ok"}`}><i />{syncing ? "Guardando…" : "Guardado"}</span>
              <button className="round-btn" onClick={() => setDark((p) => !p)} title={dark ? "Modo claro" : "Modo oscuro"} aria-label="Cambiar tema">{dark ? "☀️" : "🌙"}</button>
              <div className="notif-wrap" style={{ position: "relative" }}>
                <button className="round-btn" onClick={() => setShowNotif((p) => !p)} aria-label="Notificaciones"><IC n="warn" s={17} />{unread > 0 && <span className="notif-badge" />}</button>
                {showNotif && (
                  <div className="notif-panel">
                    <div style={{ padding: "14px 16px", borderBottom: "1px solid var(--bdr)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <b style={{ fontFamily: "var(--font-h)" }}>Notificaciones</b>
                      {unread > 0 && <span className="bdg" style={{ background: "var(--err-bg)", color: "var(--err)" }}>{unread} nuevas</span>}
                    </div>
                    {notifications.length === 0 ? (
                      <div style={{ padding: "32px 16px", textAlign: "center", color: "var(--txt3)", fontSize: 13 }}>Sin notificaciones</div>
                    ) : (<>
                      <div style={{ maxHeight: 320, overflowY: "auto" }}>
                        {notifications.map((n) => (
                          <div key={n.id} style={{ padding: "11px 16px", borderBottom: "1px solid var(--bdr)", background: n.read ? "transparent" : "var(--pri-bg)", display: "flex", gap: 10 }}>
                            <span style={{ fontSize: 17 }}>{n.icon}</span>
                            <div style={{ flex: 1 }}><div style={{ fontSize: 12.5 }}>{n.text}</div><div style={{ fontSize: 10.5, color: "var(--txt3)", marginTop: 2 }}>{n.time}</div></div>
                          </div>
                        ))}
                      </div>
                      <div style={{ padding: 10, textAlign: "center" }}><button className="link" onClick={() => { setNotifications([]); setShowNotif(false); }}>Limpiar todas</button></div>
                    </>)}
                  </div>
                )}
              </div>
              {company.logo
                ? <img src={company.logo} alt={company.name} title={company.name} className="avatar" style={{ objectFit: "cover", borderRadius: company.logoShape === "circle" ? "50%" : 10 }} />
                : <div className="avatar" title={user.displayName}>{(company.name || user.email).charAt(0).toUpperCase()}</div>}
            </div>
          </div>

          <div className="content">
            {page === "dashboard" && <Dashboard clients={clients} products={products} invoices={invoices} quotes={quotes} onNav={nav} />}
            {page === "clients" && <Clients clients={clients} setClients={setClients} invoices={invoices} quotes={quotes} />}
            {page === "products" && <Products products={products} setProducts={setProducts} categories={categories} setCategories={setCategories} company={company} template={template} />}
            {page === "invoices" && <Invoices invoices={invoices} setInvoices={setInvoices} clients={clients} products={products} company={company} template={template} pushNotif={pushNotif} />}
            {page === "quotes" && <Quotes onNav={nav} qtemplates={qtemplates} setQtemplates={setQtemplates} setClients={setClients} quotes={quotes} setQuotes={setQuotes} invoices={invoices} setInvoices={setInvoices} clients={clients} products={products} company={company} template={template} pushNotif={pushNotif} />}
            {page === "iva" && <Iva invoices={invoices} clients={clients} company={company} />}
            {page === "settings" && <Settings company={company} setCompany={setCompany} template={template} setTemplate={setTemplate} backup={backup} />}
          </div>
          <div className="app-foot"><span>© {new Date().getFullYear()} Clienfy · Creado por Jose Luis Maya</span><span className="hide-mobile">{company.name}</span></div>
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Principal">
        {NAV.filter((n) => MAIN_NAV.includes(n.k)).map((item) => (
          <button key={item.k} className={`mobile-nav-item${page === item.k ? " active" : ""}`} onClick={() => nav(item.k)}>
            <IC n={item.i} s={22} /><span>{item.l}</span>
          </button>
        ))}
        <button className={`mobile-nav-item${!MAIN_NAV.includes(page) || more ? " active" : ""}`} onClick={() => setMore((p) => !p)} aria-expanded={more}>
          <IC n="menu" s={22} /><span>Más</span>
        </button>
      </nav>
      {more && (
        <div className="share-panel more-panel" style={{ zIndex: 600, alignItems: "flex-end", paddingBottom: "calc(var(--mobile-nav-h) + env(safe-area-inset-bottom,0px))" }} onClick={(e) => e.target === e.currentTarget && setMore(false)}>
          <div className="share-sheet" style={{ borderRadius: 20, margin: "0 10px", width: "calc(100% - 20px)" }}>
            <div style={{ fontSize: 12, color: "var(--txt3)", marginBottom: 10 }}>{company.name} · {user.email}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 12 }}>
              {NAV.filter((n) => !MAIN_NAV.includes(n.k)).map((item) => (
                <button key={item.k} onClick={() => nav(item.k)} className="btn btn-sec" style={{ flexDirection: "column", gap: 6, padding: "14px 6px", ...(page === item.k ? { borderColor: "var(--pri)", color: "var(--pri)" } : {}) }}>
                  <IC n={item.i} s={22} /><span style={{ fontSize: 12 }}>{item.l}</span>
                </button>
              ))}
              <button onClick={() => setDark((p) => !p)} className="btn btn-sec" style={{ flexDirection: "column", gap: 6, padding: "14px 6px" }}>
                <span style={{ fontSize: 20, lineHeight: 1 }}>{dark ? "☀️" : "🌙"}</span><span style={{ fontSize: 12 }}>{dark ? "Modo claro" : "Modo oscuro"}</span>
              </button>
            </div>
            <button onClick={() => fbAuth.signOut()} className="btn btn-sec" style={{ width: "100%" }}><IC n="x" s={14} />Cerrar sesión</button>
          </div>
        </div>
      )}
    </>
  );
}
