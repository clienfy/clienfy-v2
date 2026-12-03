import { useMemo, useState } from "react";
import { uid, fmt, fdate, calcDoc, todayISO } from "../lib/utils";
import { interpretMessage } from "../lib/assistant";
import { IC, NumInput, toast } from "./ui";

const EXAMPLE = `Hola buenas, soy Javier Méndez. Necesito presupuesto para 2 puertas de haya lacadas en blanco y 3 ventanas para barnizar. También un armario empotrado. Lo necesitaría para el 15 de marzo. Gracias`;
const today = () => todayISO();
const plus30 = () => todayISO(30);
const Step = ({ n, title, done, children }) => (
  <div style={{ display: "flex", gap: 12, marginBottom: 18 }}>
    <div style={{ width: 28, height: 28, borderRadius: 14, flexShrink: 0, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 800, background: done ? "var(--ok)" : "var(--pri)", color: "#fff" }}>{done ? "✓" : n}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 8 }}>{title}</div>
      {children}
    </div>
  </div>
);

// Asistente en pasos: mensaje → cliente → nombre y fecha → productos y precios → presupuesto listo para revisar
export const QuoteAssistant = ({ clients, products, quotes, invoices, company, nextNumber, onClose, onCreate }) => {
  const [text, setText] = useState("");
  const [res, setRes] = useState(null);
  const [clientId, setClientId] = useState("");
  const [newC, setNewC] = useState(null); // {name, phone, email}
  const [number, setNumber] = useState(nextNumber);
  const [date, setDate] = useState(today());
  const [due, setDue] = useState(plus30());
  const [noteDeadline, setNoteDeadline] = useState(true);
  const [noteMsg, setNoteMsg] = useState(false);
  const [lines, setLines] = useState([]);

  const analyze = () => {
    if (text.trim().length < 8) return toast("Pega primero el mensaje del cliente.");
    const r = interpretMessage(text, { clients, products, quotes, invoices });
    setRes(r);
    const best = r.candidates[0];
    setClientId(best && best.score >= 4 ? best.client.id : "");
    setNewC(!best || best.score < 4 ? { name: r.introName || "", phone: r.phone || "", email: r.email || "" } : null);
    const iva = Number(company?.ivaDefault ?? 21);
    setLines(r.lines.map((l) => ({
      id: uid(), productId: l.suggest?.productId || "", name: l.desc, qty: l.qty,
      price: l.suggest?.price || 0, iva: l.suggest?.iva ?? iva, discount: 0, _hint: l.suggest ? `Precio de ${l.suggest.from}` : "",
    })));
    setNumber(nextNumber); setDate(today()); setDue(plus30());
  };

  const upd = (id, k, v) => setLines((p) => p.map((l) => (l.id === id ? { ...l, [k]: v, _hint: k === "price" ? "" : l._hint } : l)));
  const client = clients.find((c) => c.id === clientId);
  const hasIva = newC ? true : client?.hasIva !== false;
  const total = useMemo(() => calcDoc({ items: lines }, hasIva).total, [lines, hasIva]);
  const missingPrice = lines.filter((l) => !Number(l.price)).length;
  const clientOk = !!clientId || (newC && newC.name.trim());

  const create = () => {
    if (!clientOk) return toast("Elige un cliente o escribe el nombre del nuevo.");
    if (!lines.length) return toast("Añade al menos un trabajo.");
    let cid = clientId, nc = null;
    if (!cid) {
      nc = { id: uid(), name: newC.name.trim(), company: "", email: newC.email || "", phone: newC.phone || "", address: "", provincia: "", poblacion: "", cp: "", nif: "", hasIva: true };
      cid = nc.id;
    }
    const notes = [
      noteDeadline && res?.deadline ? `Entrega solicitada por el cliente: ${fdate(res.deadline)}.` : "",
      noteMsg ? `Petición del cliente: «${text.trim()}»` : "",
    ].filter(Boolean).join("\n");
    onCreate({
      newClient: nc,
      cur: { id: "", number: number.trim() || nextNumber, type: "quote", clientId: cid, date, dueDate: due, status: "pending", items: [], notes },
      lines: lines.map(({ _hint, ...l }) => l),
    });
  };

  const field = { display: "grid", gap: 4 };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 820 }}>
        <div className="mhdr">
          <h2 style={{ fontSize: 17 }}>✨ Asistente de presupuestos</h2>
          <button className="ico-btn" onClick={onClose}><IC n="x" s={17} /></button>
        </div>
        <div className="mbdy">
          <Step n={1} title="Pega el mensaje del cliente" done={!!res}>
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="Copia aquí el WhatsApp o el correo que te ha escrito el cliente…" />
            <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button className="btn btn-pri btn-sm" onClick={analyze}>{res ? "Volver a interpretar" : "Interpretar mensaje"}</button>
              {!text && <button className="btn btn-sec btn-sm" onClick={() => setText(EXAMPLE)}>Probar con un ejemplo</button>}
              <span style={{ fontSize: 11, color: "var(--txt3)" }}>Todo se hace en tu navegador: el mensaje no se envía a ningún sitio.</span>
            </div>
          </Step>

          {res && <>
            <Step n={2} title={clientId || (newC && newC.name) ? "Cliente" : "No he reconocido al cliente. ¿Quién es?"} done={!!clientOk}>
              {res.candidates.length > 0 && <div style={{ display: "grid", gap: 6, marginBottom: 8 }}>
                {res.candidates.map((c) => (
                  <label key={c.client.id} style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", textTransform: "none", letterSpacing: 0, padding: "8px 10px", border: `1px solid ${clientId === c.client.id ? "var(--pri)" : "var(--bdr)"}`, borderRadius: 8 }}>
                    <input type="radio" style={{ width: "auto" }} checked={clientId === c.client.id} onChange={() => { setClientId(c.client.id); setNewC(null); }} />
                    <span style={{ flex: 1 }}><b>{c.client.name}</b>{c.client.company ? ` · ${c.client.company}` : ""}<span style={{ color: "var(--txt3)", fontSize: 11 }}> — coincide: {c.why.join(", ")}</span></span>
                  </label>
                ))}
              </div>}
              <div style={{ display: "grid", gap: 8 }}>
                <select value={clientId} onChange={(e) => { setClientId(e.target.value); setNewC(e.target.value ? null : { name: res.introName || "", phone: res.phone || "", email: res.email || "" }); }}>
                  <option value="">— Cliente nuevo (rellena los datos) —</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` (${c.company})` : ""}</option>)}
                </select>
                {newC && <div className="fgrid">
                  <div style={field}><label>Nombre del cliente nuevo *</label><input value={newC.name} onChange={(e) => setNewC((p) => ({ ...p, name: e.target.value }))} placeholder="Nombre y apellidos" /></div>
                  <div style={field}><label>Teléfono</label><input value={newC.phone} onChange={(e) => setNewC((p) => ({ ...p, phone: e.target.value }))} inputMode="tel" /></div>
                </div>}
              </div>
            </Step>

            <Step n={3} title="¿Cómo se llama el presupuesto y para cuándo?" done={!!number.trim()}>
              <div className="fgrid">
                <div style={field}><label>Nombre / número</label><input value={number} onChange={(e) => setNumber(e.target.value)} /></div>
                <div style={field}><label>Fecha</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
                <div style={field}><label>Válido hasta</label><input type="date" value={due} onChange={(e) => setDue(e.target.value)} /></div>
              </div>
              {res.deadline && <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, textTransform: "none", letterSpacing: 0, cursor: "pointer" }}>
                <input type="checkbox" style={{ width: "auto" }} checked={noteDeadline} onChange={(e) => setNoteDeadline(e.target.checked)} />
                El cliente pide el trabajo para el <b>{fdate(res.deadline)}</b>: añadirlo a las notas
              </label>}
              <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, textTransform: "none", letterSpacing: 0, cursor: "pointer" }}>
                <input type="checkbox" style={{ width: "auto" }} checked={noteMsg} onChange={(e) => setNoteMsg(e.target.checked)} />
                Guardar el mensaje original en las notas
              </label>
            </Step>

            <Step n={4} title={lines.length ? `Productos y precios (${lines.length} ${lines.length === 1 ? "trabajo detectado" : "trabajos detectados"})` : "No he encontrado trabajos. Añádelos a mano"} done={lines.length > 0 && missingPrice === 0}>
              {missingPrice > 0 && lines.length > 0 && <div style={{ fontSize: 12, color: "var(--warn)", marginBottom: 8 }}>⚠ Me falta el precio de {missingPrice} {missingPrice === 1 ? "línea" : "líneas"}. Rellénalo, o déjalo y complétalo en el presupuesto.</div>}
              {lines.map((l) => (
                <div key={l.id} style={{ padding: "10px 0", borderBottom: "1px solid var(--bdr)" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "minmax(160px,1fr) 70px 110px 28px", gap: 8, alignItems: "center" }}>
                    <input value={l.name} onChange={(e) => upd(l.id, "name", e.target.value)} placeholder="Descripción" />
                    <NumInput value={l.qty} onChange={(v) => upd(l.id, "qty", v)} style={{ textAlign: "center" }} placeholder="Cant." />
                    <NumInput value={l.price} onChange={(v) => upd(l.id, "price", v)} placeholder="Precio €" style={{ textAlign: "right", borderColor: Number(l.price) ? undefined : "var(--warn)" }} />
                    <button className="ico-btn err" title="Quitar" onClick={() => setLines((p) => p.filter((x) => x.id !== l.id))}><IC n="x" s={13} /></button>
                  </div>
                  {l._hint && <div style={{ fontSize: 11, color: "var(--txt3)", marginTop: 4 }}>💡 {l._hint} (puedes cambiarlo)</div>}
                </div>
              ))}
              <button className="btn btn-sec btn-sm" style={{ marginTop: 10 }} onClick={() => setLines((p) => [...p, { id: uid(), productId: "", name: "", qty: 1, price: 0, iva: Number(company?.ivaDefault ?? 21), discount: 0 }])}><IC n="plus" s={13} />Añadir línea</button>
              <div style={{ textAlign: "right", marginTop: 10, fontSize: 13, color: "var(--txt2)" }}>Total{hasIva ? " (con IVA)" : ""}: <b style={{ fontSize: 17, color: "var(--pri)" }}>{fmt(total)}</b></div>
            </Step>
          </>}
        </div>
        <div className="mftr">
          <button className="btn btn-sec" onClick={onClose}>Cancelar</button>
          {res && <button className="btn btn-pri" onClick={create}>Crear presupuesto y revisarlo</button>}
        </div>
      </div>
    </div>
  );
};
