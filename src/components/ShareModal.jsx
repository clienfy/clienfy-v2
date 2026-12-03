import { useState } from "react";
import { fmt, fdate, calcDoc } from "../lib/utils";
import { makeDocPdf } from "../lib/docs";
import { downloadBlob, safeName } from "../lib/pdf";
import { waLink, mailtoLink, gmailLink, phoneDigits } from "../lib/share";
import { IC, toast } from "../components/ui";

// ─── ENVIAR FACTURA / PRESUPUESTO ────────────────────────────────────────────
// WhatsApp: abre el chat del cliente con el mensaje ya escrito y descarga el PDF para adjuntarlo.
// Móvil: «Compartir» adjunta el PDF directamente.
export const ShareModal = ({ doc, client, company, template, type, reminder, onClose, pushNotif }) => {
  const [busy, setBusy] = useState(false);
  const docType = type === "invoice" ? "factura" : "presupuesto";
  const clientName = client?.name || "";
  const amount = fmt(calcDoc(doc, client?.hasIva !== false).total);
  const firstName = (clientName.trim().split(/s+/)[0] || "").toLowerCase().replace(/^./, (c) => c.toUpperCase());

  const defaultMsg = reminder
    ? `Hola ${firstName}, te escribo de ${company.name}. Te recuerdo que la factura ${doc.number} por importe de ${amount} venció el ${fdate(doc.dueDate)} y sigue pendiente de pago.${template?.paymentInfo ? `\n\n${template.paymentInfo}` : ""}\n\nSi ya la has abonado, ignora este mensaje. ¡Gracias!`
    : `Hola ${firstName}, te envío ${type === "invoice" ? "la factura" : "el presupuesto"} ${doc.number} por importe de ${amount}.${type === "quote" && doc.dueDate ? ` Válido hasta el ${fdate(doc.dueDate)}.` : ""}\n\nCualquier duda, dime. Un saludo,\n${company.name}`;

  const [msg, setMsg] = useState(defaultMsg);
  const [phone, setPhone] = useState(client?.phone || "");
  const [email, setEmail] = useState(client?.email || "");
  const subject = `${reminder ? "Recordatorio de pago — " : ""}${docType[0].toUpperCase() + docType.slice(1)} ${doc.number} — ${company.name}`;
  const fileName = `${safeName(doc.number)}.pdf`;
  const note = (t, i) => pushNotif && pushNotif(t, i);

  const getPdf = () => makeDocPdf(doc, client, company, template || {}, type);
  const run = async (fn) => {
    setBusy(true);
    try { await fn(); } catch (e) { console.error(e); toast("No se pudo completar el envío.", "err"); }
    finally { setBusy(false); }
  };

  const doWhatsApp = () => {
    if (phoneDigits(phone).length < 9) return toast("Escribe el teléfono del cliente para abrir su chat.");
    const w = window.open("about:blank", "_blank"); // se abre ya, antes de generar el PDF, para que no lo bloquee el navegador
    return run(async () => {
      const blob = await getPdf();
      downloadBlob(blob, fileName);
      const url = waLink(phone, `${msg}\n\n📎 Te adjunto el PDF (${fileName}).`);
      if (w) w.location.href = url; else window.open(url, "_blank");
      note(`💬 ${doc.number} → WhatsApp de ${clientName}`, "💬");
      toast("PDF descargado. Arrástralo o adjúntalo en el chat de WhatsApp.", "ok");
      onClose();
    });
  };

  const doNative = () => run(async () => {
    const blob = await getPdf();
    const file = new File([blob], fileName, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ title: subject, text: msg, files: [file] }); note(`📤 ${doc.number} compartida`, "📤"); onClose(); }
      catch (e) { if (e?.name !== "AbortError") throw e; }
    } else {
      downloadBlob(blob, fileName);
      toast("Tu navegador no puede adjuntar archivos: PDF descargado.", "ok");
    }
  });

  const doEmail = (gmail) => {
    const link = (gmail ? gmailLink : mailtoLink)(email, subject, `${msg}\n\n(Adjunto el PDF ${fileName})`);
    return run(async () => {
      downloadBlob(await getPdf(), fileName);
      if (gmail) window.open(link, "_blank"); else window.location.href = link;
      note(`📧 ${doc.number} → email a ${clientName}`, "📧");
      toast("PDF descargado. Adjúntalo al correo.", "ok");
      onClose();
    });
  };

  const doDownload = () => run(async () => {
    downloadBlob(await getPdf(), fileName);
    note(`📥 ${doc.number} descargada`, "📥");
    onClose();
  });

  const doCopy = async () => {
    await navigator.clipboard?.writeText(msg);
    toast("Mensaje copiado ✓", "ok");
  };

  const Btn = ({ icon, label, sub, col, bg, onClick }) => (
    <button onClick={onClick} disabled={busy}
      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "12px 6px", borderRadius: 14, background: bg, border: `1px solid ${col}25`, cursor: busy ? "wait" : "pointer", fontFamily: "inherit", opacity: busy ? .55 : 1 }}>
      <span style={{ fontSize: 22 }}>{icon}</span>
      <span style={{ fontSize: 12, fontWeight: 700, color: col }}>{label}</span>
      <span style={{ fontSize: 9, color: "var(--txt3)", textAlign: "center", lineHeight: 1.2 }}>{sub}</span>
    </button>
  );

  return (
    <div className="share-panel" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="share-sheet">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <div>
            <h3 style={{ fontSize: 17, fontWeight: 800 }}>{reminder ? "🔔 Recordar pago" : `📤 Enviar ${docType}`}</h3>
            <p style={{ fontSize: 12, color: "var(--txt3)", marginTop: 3 }}>{doc.number} · {amount}{clientName ? " · " + clientName : ""}</p>
          </div>
          <button className="ico-btn" onClick={onClose}><IC n="x" s={16} /></button>
        </div>

        <div className="fgrid" style={{ marginBottom: 10 }}>
          <div><label>WhatsApp / teléfono</label><input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="666 000 000" /></div>
          <div><label>Email</label><input value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" placeholder="cliente@correo.com" /></div>
        </div>
        <label>Mensaje (editable)</label>
        <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={6} style={{ marginBottom: 12 }} />

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
          <Btn icon="💬" label="WhatsApp" sub="Abre el chat con el mensaje" col="#25D366" bg="rgba(37,211,102,.12)" onClick={doWhatsApp} />
          <Btn icon="📧" label="Email" sub="Abre tu correo" col="#e84393" bg="rgba(232,67,147,.12)" onClick={() => doEmail(false)} />
          <Btn icon="✉️" label="Gmail" sub="Redacta en Gmail" col="#ea4335" bg="rgba(234,67,53,.12)" onClick={() => doEmail(true)} />
          <Btn icon="📥" label="Descargar PDF" sub="Archivo .pdf" col="#e74c3c" bg="rgba(231,76,60,.12)" onClick={doDownload} />
          <Btn icon="📤" label="Compartir" sub="Móvil: adjunta el PDF" col="#8e44ad" bg="rgba(142,68,173,.12)" onClick={doNative} />
          <Btn icon="📋" label="Copiar texto" sub="Copia el mensaje" col="#16a085" bg="rgba(22,160,133,.12)" onClick={doCopy} />
        </div>
        {busy && <p style={{ textAlign: "center", fontSize: 12, color: "var(--txt3)", padding: "10px 0 0" }}>⏳ Generando PDF…</p>}
        <p style={{ fontSize: 11, color: "var(--txt3)", marginTop: 10, lineHeight: 1.5 }}>
          WhatsApp y el correo no permiten adjuntar archivos desde una web: se descarga el PDF y solo tienes que arrastrarlo al chat. Desde el móvil, «Compartir» lo adjunta directamente.
        </p>
      </div>
    </div>
  );
};
