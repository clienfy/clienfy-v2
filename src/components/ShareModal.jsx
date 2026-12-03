import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast } from "../components/ui";

// ─── SHARE INVOICE MODAL ─────────────────────────────────────────────────────
export const ShareModal = ({doc, client, company, template, type, onClose, pushNotif}) => {
  const [preparing, setPreparing] = useState(false);
  const docType = type === "invoice" ? "factura" : "presupuesto";
  const docTypeCap = docType.charAt(0).toUpperCase() + docType.slice(1);
  const docName = doc.number;
  const clientName = client?.name || "";
  const clientEmail = client?.email || "";
  const amount = fmt(calcDoc(doc, client?.hasIva !== false).total);

  const getBlob = () => {
    const html = buildInvoiceHTML(doc, client, company, template||{}, type);
    return new Blob([html], {type:"text/html;charset=utf-8"});
  };

  const downloadFile = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), {href:url, download:name});
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const doShare = async (method) => {
    setPreparing(true);
    const fileName = `${docName}.html`;
    const blob = getBlob();
    const file = new File([blob], fileName, {type:"text/html"});
    const docText = `${docTypeCap} *${docName}* de *${company.name}*\nImporte: *${amount}*\nCliente: ${clientName}`;

    try {
      if (method === "download") {
        downloadFile(blob, fileName);
        pushNotif && pushNotif(`📥 ${docName} descargada`, "📥");
        onClose(); return;
      }
      if (method === "native") {
        if (navigator.canShare && navigator.canShare({files:[file]})) {
          await navigator.share({ title:`${docTypeCap} ${docName}`, text:`${docTypeCap} de ${company.name} — ${amount}`, files:[file] });
          pushNotif && pushNotif(`📤 ${docName} compartida`, "📤");
          onClose(); return;
        }
        downloadFile(blob, fileName);
        pushNotif && pushNotif(`📥 ${docName} descargada`, "📥");
        onClose(); return;
      }
      if (method === "whatsapp") {
        downloadFile(blob, fileName);
        setTimeout(() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(docText + "\n\n📎 Archivo: " + fileName)}`, "_blank"), 700);
        pushNotif && pushNotif(`💬 ${docName} preparada para WhatsApp`, "💬");
        onClose(); return;
      }
      if (method === "telegram") {
        downloadFile(blob, fileName);
        setTimeout(() => window.open(`https://t.me/share/url?url=${encodeURIComponent("https://clienfy.app")}&text=${encodeURIComponent(docText)}`, "_blank"), 700);
        pushNotif && pushNotif(`✈️ ${docName} preparada para Telegram`, "✈️");
        onClose(); return;
      }
      if (method === "email") {
        const sub = encodeURIComponent(`${docTypeCap} ${docName} — ${company.name}`);
        const body = encodeURIComponent(`Estimado/a ${clientName},\n\nAdjunto la ${docType} ${docName} por importe de ${amount}.\nDescarga y adjunta el archivo ${fileName}.\n\nUn saludo,\n${company.name}\n${company.email}`);
        downloadFile(blob, fileName);
        setTimeout(() => { window.location.href = `mailto:${clientEmail}?subject=${sub}&body=${body}`; }, 700);
        pushNotif && pushNotif(`📧 ${docName} preparada para email`, "📧");
        onClose(); return;
      }
      if (method === "copy") {
        const txt = `${docTypeCap}: ${docName}\nCliente: ${clientName}\nImporte: ${amount}\nFecha: ${fdate(doc.date)}`;
        await navigator.clipboard?.writeText(txt);
        pushNotif && pushNotif(`📋 ${docName} copiada al portapapeles`, "📋");
        onClose(); return;
      }
    } finally {
      setPreparing(false);
    }
  };

  const opts = [
    {id:"whatsapp", l:"WhatsApp",  s:"Descarga + abre app", icon:"💬", col:"#25D366", bg:"rgba(37,211,102,.12)"},
    {id:"telegram", l:"Telegram",  s:"Descarga + abre app", icon:"✈️",  col:"#0088cc", bg:"rgba(0,136,204,.12)"},
    {id:"email",    l:"Email",     s:"Descarga + abre correo",icon:"📧",col:"#e84393", bg:"rgba(232,67,147,.12)"},
    {id:"download", l:"Descargar", s:"Guarda archivo HTML",  icon:"📥", col:"#e74c3c", bg:"rgba(231,76,60,.12)"},
    {id:"native",   l:"Compartir", s:"Sistema nativo móvil", icon:"📤", col:"#8e44ad", bg:"rgba(142,68,173,.12)"},
    {id:"copy",     l:"Copiar",    s:"Copia datos",          icon:"📋", col:"#16a085", bg:"rgba(22,160,133,.12)"},
  ];

  return (
    <div className="share-panel" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="share-sheet">
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6}}>
          <div>
            <h3 style={{fontSize:17,fontWeight:800}}>📤 Enviar {docType}</h3>
            <p style={{fontSize:12,color:"var(--txt3)",marginTop:3}}>{docName} · {amount}{clientName?" · "+clientName:""}</p>
          </div>
          <button className="ico-btn" onClick={onClose}><IC n="x" s={16}/></button>
        </div>
        <div style={{background:"var(--pri-bg)",border:"1px solid var(--pri-bdr)",borderRadius:8,padding:"9px 13px",fontSize:12,color:"var(--txt2)",marginBottom:14,lineHeight:1.5}}>
          💡 Para WhatsApp, Telegram y Email el archivo se <strong>descarga primero</strong> para que puedas adjuntarlo. Luego se abre la app correspondiente.
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:preparing?12:0}}>
          {opts.map(o=>(
            <button key={o.id} onClick={()=>doShare(o.id)} disabled={preparing}
              style={{display:"flex",flexDirection:"column",alignItems:"center",gap:5,padding:"13px 6px",borderRadius:14,background:o.bg,border:`1px solid ${o.col}25`,cursor:preparing?"wait":"pointer",transition:"var(--tr)",fontFamily:"inherit",opacity:preparing?.55:1}}
              onMouseEnter={e=>{if(!preparing){e.currentTarget.style.transform="translateY(-2px)";e.currentTarget.style.boxShadow=`0 5px 16px ${o.col}30`}}}
              onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow=""}}>
              <span style={{fontSize:24}}>{o.icon}</span>
              <span style={{fontSize:12,fontWeight:700,color:o.col}}>{o.l}</span>
              <span style={{fontSize:9,color:"var(--txt3)",textAlign:"center",lineHeight:1.2}}>{o.s}</span>
            </button>
          ))}
        </div>
        {preparing&&<p style={{textAlign:"center",fontSize:12,color:"var(--txt3)",padding:"8px 0"}}>⏳ Preparando…</p>}
      </div>
    </div>
  );
};


