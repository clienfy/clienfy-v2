import { useEffect, useRef, useState } from "react";
import { fdate } from "../lib/utils";
import { downloadJSON } from "../lib/csv";
import { listSnapshots, saveSnapshot, counts } from "../lib/snapshots";
import { planRestore, validateBackup } from "../lib/restore";
import { IC, Confirm, toast } from "./ui";

const KIND = { clients: "Cliente", products: "Producto", invoices: "Factura", quotes: "Presupuesto" };
const itemName = (k, it) => (k === "clients" || k === "products" ? it.name : it.number) || "(sin nombre)";
const Sum = ({ c }) => <span style={{ color: "var(--txt3)", fontSize: 11 }}>{c.clients} clientes · {c.products} productos · {c.invoices} facturas · {c.quotes} presupuestos</span>;

export const BackupPanel = ({ companyId, data, exportAll, onRestore, trash, onRestoreTrash, onPurge, onEmptyTrash }) => {
  const [snaps, setSnaps] = useState([]);
  const [pending, setPending] = useState(null); // {name, backup, plan}
  const [overwrite, setOverwrite] = useState(false);
  const [withSettings, setWithSettings] = useState(false);
  const [conf, setConf] = useState(null);
  const fileRef = useRef();

  const reload = () => listSnapshots(companyId).then(setSnaps);
  useEffect(() => { reload(); }, [companyId]); // eslint-disable-line react-hooks/exhaustive-deps

  const stage = (name, backup) => {
    const err = validateBackup(backup);
    if (err) return toast(err, "err");
    setPending({ name, backup }); setOverwrite(false); setWithSettings(false);
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    try { stage(f.name, JSON.parse(await f.text())); } catch { toast("No se pudo leer el archivo (¿es un .json de Clienfy?).", "err"); }
  };
  const plan = pending ? planRestore(data, pending.backup, overwrite) : null;
  const total = plan ? Object.values(plan.stats).reduce((s, x) => s + x.added + x.replaced, 0) : 0;
  const apply = () => {
    const stats = onRestore(pending.backup, overwrite, withSettings);
    const n = Object.values(stats).reduce((s, x) => s + x.added + x.replaced, 0);
    toast(`Restauración completada: ${n} elementos ✔`, "ok");
    setPending(null);
  };

  const days = (iso) => Math.max(0, 60 - Math.floor((Date.now() - new Date(iso).getTime()) / 864e5));
  const Row = ({ children }) => <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: "1px solid var(--bdr)", flexWrap: "wrap" }}>{children}</div>;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="card">
        <h3 style={{ fontSize: 14, marginBottom: 8 }}>Copia de seguridad</h3>
        <p style={{ color: "var(--txt2)", fontSize: 13, marginBottom: 14, maxWidth: 560 }}>
          Descarga todos tus datos en un archivo. Guárdalo en un sitio seguro (correo, Drive…): es tu red de seguridad. Además, la app guarda sola una copia al día en este dispositivo.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-pri" onClick={() => { exportAll(); toast("Copia descargada ✔", "ok"); }}><IC n="dl" s={15} />Descargar copia (.json)</button>
          <button className="btn btn-sec" onClick={async () => { await saveSnapshot(companyId, data, { manual: true }); reload(); toast("Copia guardada en este dispositivo ✔", "ok"); }}>Guardar copia ahora</button>
        </div>
      </div>

      <div className="card">
        <h3 style={{ fontSize: 14, marginBottom: 8 }}>Restaurar desde un archivo</h3>
        <p style={{ color: "var(--txt2)", fontSize: 13, marginBottom: 14, maxWidth: 560 }}>
          Sube una copia descargada antes. Se <b>añade lo que falte</b>; no se borra nada de lo que tienes ahora.
        </p>
        <input ref={fileRef} type="file" accept=".json,application/json" onChange={onFile} style={{ display: "none" }} />
        <button className="btn btn-sec" onClick={() => fileRef.current.click()}>Elegir archivo…</button>
        {pending && plan && (
          <div style={{ marginTop: 14, padding: 14, border: "1px solid var(--pri-bdr)", background: "var(--pri-bg)", borderRadius: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>{pending.name}</div>
            <div style={{ fontSize: 12, color: "var(--txt2)", lineHeight: 1.7 }}>
              {Object.entries(KIND).map(([k, l]) => (
                <div key={k}>{l}s: <b>{plan.stats[k].added}</b> nuevos{overwrite ? <> · <b>{plan.stats[k].replaced}</b> actualizados</> : null} <span style={{ color: "var(--txt3)" }}>(el archivo trae {plan.stats[k].inFile})</span></div>
              ))}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10, textTransform: "none", letterSpacing: 0, cursor: "pointer" }}>
              <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} style={{ width: "auto" }} />
              Si ya existe (mismo elemento), sustituir por la versión del archivo
            </label>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, textTransform: "none", letterSpacing: 0, cursor: "pointer" }}>
              <input type="checkbox" checked={withSettings} onChange={(e) => setWithSettings(e.target.checked)} style={{ width: "auto" }} />
              Restaurar también los datos de la empresa y la plantilla
            </label>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button className="btn btn-pri" onClick={apply} disabled={!total && !withSettings}>{total ? `Restaurar ${total} elementos` : "Nada nuevo que restaurar"}</button>
              <button className="btn btn-sec" onClick={() => setPending(null)}>Cancelar</button>
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ fontSize: 14, marginBottom: 4 }}>Copias automáticas en este dispositivo</h3>
        <p style={{ color: "var(--txt3)", fontSize: 12, marginBottom: 8 }}>Una al día, se conservan las últimas 10. Solo existen en este navegador.</p>
        {snaps.length === 0 ? <p style={{ color: "var(--txt3)", fontSize: 13 }}>Todavía no hay copias.</p> : snaps.map((s) => (
          <Row key={s.id}>
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{fdate(s.day)} · {new Date(s.at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}{s.manual ? " · manual" : ""}</div>
              <Sum c={s.counts || counts(s.data)} />
            </div>
            <button className="btn btn-sec btn-sm" onClick={() => downloadJSON(`clienfy-copia-${s.day}.json`, s.data)}><IC n="dl" s={13} />Descargar</button>
            <button className="btn btn-sec btn-sm" onClick={() => stage(`Copia del ${fdate(s.day)}`, s.data)}>Restaurar…</button>
          </Row>
        ))}
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
          <h3 style={{ fontSize: 14 }}>🗑 Papelera ({trash.length})</h3>
          {trash.length > 0 && <button className="btn btn-sec btn-sm" onClick={() => setConf("all")}>Vaciar papelera</button>}
        </div>
        <p style={{ color: "var(--txt3)", fontSize: 12, marginBottom: 8 }}>Lo que borras se guarda aquí 60 días y puedes recuperarlo.</p>
        {trash.length === 0 ? <p style={{ color: "var(--txt3)", fontSize: 13 }}>La papelera está vacía.</p> : trash.map((t) => (
          <Row key={t.tid}>
            <span className="bdg bdg-pending" style={{ minWidth: 86, textAlign: "center" }}>{KIND[t.kind]}</span>
            <div style={{ flex: 1, minWidth: 150 }}>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{itemName(t.kind, t.item)}</div>
              <div style={{ color: "var(--txt3)", fontSize: 11 }}>Borrado el {fdate(t.deletedAt.slice(0, 10))} · se elimina en {days(t.deletedAt)} días</div>
            </div>
            <button className="btn btn-ok btn-sm" onClick={() => onRestoreTrash(t)}>Recuperar</button>
            <button className="ico-btn err" title="Eliminar definitivamente" onClick={() => setConf(t.tid)}><IC n="del" s={14} /></button>
          </Row>
        ))}
      </div>

      {conf && <Confirm msg={conf === "all" ? "¿Vaciar la papelera? Ya no se podrá recuperar nada de lo que hay en ella." : "¿Eliminar definitivamente? Ya no se podrá recuperar."}
        onOk={() => { conf === "all" ? onEmptyTrash() : onPurge(conf); setConf(null); }} onCancel={() => setConf(null)} />}
    </div>
  );
};
