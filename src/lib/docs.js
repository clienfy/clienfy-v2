import { fmt, fdate, calcDoc } from "./utils";
import { htmlToPdfBlob, downloadBlob, safeName } from "./pdf";
import { toast } from "../components/ui";

// Escapa HTML en todas las cadenas (evita inyección de código en facturas/catálogos)
const escStr = (s) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
const escObj = (v) => {
  if (typeof v === "string") return escStr(v);
  if (Array.isArray(v)) return v.map(escObj);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escObj(x)]));
  return v;
};

// ─── PDF DESCARGA ─────────────────────────────────────────────────────────────
export const dlHTML = (html, name) => {
  const b = new Blob([html],{type:"text/html;charset=utf-8"});
  const a = Object.assign(document.createElement("a"),{href:URL.createObjectURL(b),download:name});
  document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(a.href);
};

export const buildInvoiceHTML = (doc, client, company, tpl={}, type="invoice") => {
  doc=escObj(doc); client=escObj(client); company=escObj(company||{}); tpl=escObj(tpl||{});
  const calc = calcDoc(doc, client?.hasIva!==false);
  const title = type==="invoice" ? "FACTURA" : "PRESUPUESTO";
  const pc = tpl.primaryColor||company.primaryColor||"#1d6ef5";
  const ac = tpl.accentColor||company.accentColor||"#11c48a";
  const font = tpl.font||"Montserrat";
  const layout = tpl.layout||"classic";
  const hdrStyle = layout==="modern"
    ? `background:${pc};color:#fff;padding:32px 40px;margin:-40px -40px 32px;`
    : layout==="minimal"
    ? `border-bottom:2px solid ${pc};padding-bottom:20px;margin-bottom:28px;`
    : `border-bottom:3px solid ${pc};padding-bottom:24px;margin-bottom:32px;`;
  const tc = layout==="modern"?"#fff":pc;
  const nc = layout==="modern"?"rgba(255,255,255,0.85)":ac;
  const sc = layout==="modern"?"rgba(255,255,255,0.65)":"#888";
  const logoHtml = company.logo ? `<img src="${company.logo}" style="max-height:60px;max-width:160px;object-fit:contain;margin-bottom:8px;" alt="logo">` : "";
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>${title} ${doc.number}</title>
<link href="https://fonts.googleapis.com/css2?family=${font.replace(/ /g,"+")}:wght@400;600;700;900&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'${font}',Arial,sans-serif;color:#111;background:#fff;padding:40px;font-size:13px;max-width:860px;margin:0 auto;line-height:1.55}
.hdr{display:flex;justify-content:space-between;align-items:flex-start;${hdrStyle}}
.co-name{font-size:22px;font-weight:900;color:${tc}}
.co-info{font-size:11px;color:${sc};margin-top:6px;line-height:1.8}
.dt{font-size:28px;font-weight:900;color:${tc};letter-spacing:2px;text-align:right}
.dn{font-size:14px;font-weight:700;color:${nc};text-align:right;margin-top:4px}
.dd{font-size:11px;color:${sc};text-align:right;margin-top:8px;line-height:1.8}
.spill{display:inline-block;padding:3px 12px;border-radius:20px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:1px;background:${doc.status==="paid"?"#d1fae5":"#fef3c7"};color:${doc.status==="paid"?"#065f46":"#92400e"};margin-top:6px}
.parties{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin:28px 0}
.pbox{background:#f8f9fa;border-left:4px solid ${pc};padding:14px 18px;border-radius:4px}
.plbl{font-size:9px;text-transform:uppercase;letter-spacing:2px;color:#aaa;margin-bottom:6px;font-weight:700}
.pname{font-size:15px;font-weight:800;color:#111;margin-bottom:4px}
.pinfo{font-size:11px;color:#555;line-height:1.8}
table{width:100%;border-collapse:collapse;margin:20px 0}
thead tr{background:${pc};color:#fff}
thead th{padding:10px 14px;font-size:10px;text-transform:uppercase;letter-spacing:1px;font-weight:700}
tbody tr:nth-child(even){background:#f8f9fa}
tbody td{padding:10px 14px;border-bottom:1px solid #eee;font-size:12px}
.tr{text-align:right}
.totw{display:flex;justify-content:flex-end;margin-top:12px}
.tots{width:290px}
.trow{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #eee;font-size:13px;color:#555}
.ttot{background:${pc};color:#fff;padding:12px 16px;border-radius:6px;margin-top:10px;display:flex;justify-content:space-between;font-size:16px;font-weight:900}
.ttot span:last-child{color:${ac}}
.nbox{margin-top:20px;padding:14px 18px;border-radius:6px;font-size:12px}
.notes-b{background:#fffbeb;border-left:3px solid ${ac};color:#555}
.pay-b{background:#f0f9ff;border-left:3px solid #0ea5e9;color:#0369a1}
.nbox strong{display:block;margin-bottom:4px;font-weight:700}
.foot{margin-top:44px;padding-top:16px;border-top:1px solid #e5e7eb;text-align:center;color:#aaa;font-size:10px;line-height:1.8}
@media print{body{padding:20px}.noprint{display:none!important}@page{margin:15mm;size:A4}}
</style></head><body>
<div class="noprint" style="margin-bottom:20px;display:flex;gap:12px;align-items:center;padding:12px 18px;background:#1e2440;border-radius:8px;color:#fff">
  <span style="flex:1;font-size:14px;font-weight:700">${title} ${doc.number} — ${company.name}</span>
  <button onclick="window.print()" style="background:#4f6ef7;color:#fff;border:none;padding:9px 20px;border-radius:7px;font-weight:700;font-size:13px;cursor:pointer">🖨 Imprimir / Guardar PDF</button>
  <button onclick="window.close()" style="background:#374151;color:#9ca3af;border:none;padding:9px 16px;border-radius:7px;cursor:pointer">✕</button>
</div>
<div class="hdr">
  <div>${logoHtml}<div class="co-name">${company.name}</div><div class="co-info">${company.address}<br>NIF: <strong>${company.nif}</strong><br>${company.phone} · ${company.email}<br>${company.web}</div></div>
  <div><div class="dt">${title}</div><div class="dn">${doc.number}</div><div class="dd">Emisión: <strong>${fdate(doc.date)}</strong><br>Vencimiento: <strong>${fdate(doc.dueDate)}</strong><br><span class="spill">${doc.status==="paid"?"✓ PAGADA":"⏳ PENDIENTE"}</span></div></div>
</div>
<div class="parties">
  <div class="pbox"><div class="plbl">Datos del Emisor</div><div class="pname">${company.name}</div><div class="pinfo">${company.address}<br>NIF: ${company.nif}<br>${company.email}</div></div>
  <div class="pbox"><div class="plbl">${type==="invoice"?"Facturar a":"Presupuesto para"}</div><div class="pname">${client?.name||"—"}</div><div class="pinfo">${client?.company?`<strong>${client.company}</strong><br>`:""}${client?.address||""}<br>NIF: ${client?.nif||"—"}<br>${client?.email||""}</div></div>
</div>
<table>
  <thead><tr><th style="text-align:left">Descripción</th><th class="tr">Cant.</th><th class="tr">Precio</th><th class="tr">Dto.</th>${client?.hasIva!==false?'<th class="tr">IVA</th>':""}<th class="tr">Total</th></tr></thead>
  <tbody>${calc.items.map(i=>`<tr><td><strong>${i.name}</strong></td><td class="tr">${i.qty}</td><td class="tr">${fmt(i.price)}</td><td class="tr">${i.discount||0}%</td>${client?.hasIva!==false?`<td class="tr">${i.iva}%</td>`:""}<td class="tr"><strong>${fmt(i.total)}</strong></td></tr>`).join("")}</tbody>
</table>
<div class="totw"><div class="tots">
  <div class="trow"><span>Base imponible</span><span>${fmt(calc.subtotal)}</span></div>
  ${client?.hasIva!==false?`<div class="trow"><span>IVA total</span><span>${fmt(calc.totalIva)}</span></div>`:""}
  <div class="ttot"><span>TOTAL</span><span>${fmt(calc.total)}</span></div>
</div></div>
${doc.notes?`<div class="nbox notes-b"><strong>📝 Notas</strong>${doc.notes}</div>`:""}
${tpl.paymentInfo?`<div class="nbox pay-b"><strong>💳 Pago</strong>${tpl.paymentInfo}</div>`:""}
<div class="foot">${tpl.footerText||`${company.name} · ${company.email} · ${company.web}`}${tpl.customFooter?`<br>${tpl.customFooter}`:""}<br><span style="font-size:9px;color:#ccc">Generado el ${new Date().toLocaleDateString("es-ES")}</span></div>
</body></html>`;
};

export const buildCatalogHTML = (products, company, showIvaLabel=true, showIvaPrice=true) => {
  products=escObj(products); company=escObj(company||{});
  const active = products.filter(p=>p.active);
  const pc = company.primaryColor||"#1d6ef5";
  const ac = company.accentColor||"#11c48a";
  const logoHtml = company.logo ? `<img src="${company.logo}" style="max-height:70px;object-fit:contain;display:block;margin:0 auto 16px;" alt="logo">` : "";
  const cats = [...new Set(active.map(p=>p.category||"General"))];
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>Catálogo — ${company.name}</title>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;600;700;900&display=swap" rel="stylesheet">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Montserrat',sans-serif;background:#fff;padding:40px;color:#111;max-width:860px;margin:0 auto}
.cover{text-align:center;padding:50px 0;border-bottom:4px solid ${pc};margin-bottom:36px}
.co{font-size:32px;font-weight:900;color:${pc}}
.sub{font-size:12px;color:${ac};text-transform:uppercase;letter-spacing:4px;margin-top:10px;font-weight:700}
.dt{font-size:11px;color:#999;margin-top:12px}
.section{margin:24px 0}
.section h2{font-size:10px;text-transform:uppercase;letter-spacing:3px;color:#bbb;margin-bottom:12px;padding-bottom:6px;border-bottom:1px solid #eee}
.prod{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-radius:8px;margin-bottom:7px;background:#f8f9fa;border-left:4px solid ${pc}}
.pn{font-weight:800;font-size:14px;color:#111}
.pd{font-size:11px;color:#777;margin-top:3px}
.pp{text-align:right;min-width:100px}
.pm{font-size:20px;font-weight:900;color:${pc}}
.pl{font-size:9px;color:#aaa;text-transform:uppercase;letter-spacing:1px;margin-top:2px}
.foot{text-align:center;margin-top:48px;padding-top:16px;border-top:1px solid #eee;color:#aaa;font-size:10px}
@media print{body{padding:20px}.noprint{display:none!important}@page{margin:15mm;size:A4}}
</style></head><body>
<div class="noprint" style="margin-bottom:20px;display:flex;gap:12px;align-items:center;padding:12px 18px;background:#1e2440;border-radius:8px;color:#fff">
  <span style="flex:1;font-size:14px;font-weight:700">Catálogo de Precios — ${company.name}</span>
  <button onclick="window.print()" style="background:#4f6ef7;color:#fff;border:none;padding:9px 20px;border-radius:7px;font-weight:700;font-size:13px;cursor:pointer">🖨 Imprimir / Guardar PDF</button>
</div>
<div class="cover">${logoHtml}<div class="co">${company.name}</div><div class="sub">Catálogo de Precios ${new Date().getFullYear()}</div><div class="dt">Precios ${showIvaPrice?(showIvaLabel?"con IVA incluido":"indicados"):"sin IVA"} · Actualizado ${new Date().toLocaleDateString("es-ES")}</div></div>
${cats.map(cat=>{
  const ps=active.filter(p=>(p.category||"General")===cat);
  if(!ps.length)return"";
  return`<div class="section"><h2>${cat}</h2>${ps.map(p=>{
    const price = showIvaPrice ? p.price*(1+p.iva/100) : p.price;
    const label = showIvaLabel ? (showIvaPrice?"IVA incl.":"Sin IVA") : "";
    return`<div class="prod"><div><div class="pn">${p.name}</div>${p.description?`<div class="pd">${p.description}</div>`:""}</div><div class="pp"><div class="pm">${fmt(price)}</div>${label?`<div class="pl">${label}</div>`:""}</div></div>`;
  }).join("")}</div>`;
}).join("")}
<div class="foot">${company.name} · ${company.email} · ${company.web}</div>
</body></html>`;
};

// PDF directo: se genera y descarga el .pdf con un clic
export const makeDocPdf = (doc, client, company, tpl, type="invoice") =>
  htmlToPdfBlob(buildInvoiceHTML(doc, client, company, tpl, type));
export const genPDF = async (doc, client, company, tpl, type="invoice") => {
  toast("Generando PDF…");
  try {
    const blob = await makeDocPdf(doc, client, company, tpl, type);
    downloadBlob(blob, `${safeName(doc.number)}.pdf`);
    toast("PDF descargado ✓","ok");
  } catch (e) { console.error(e); toast("No se pudo generar el PDF.","err"); }
};
export const genCatalogPDF = async (products, company, showIvaLabel, showIvaPrice) => {
  toast("Generando PDF…");
  try {
    const blob = await htmlToPdfBlob(buildCatalogHTML(products, company, showIvaLabel, showIvaPrice));
    downloadBlob(blob, `catalogo-${safeName(company.name)}.pdf`);
    toast("Catálogo descargado ✓","ok");
  } catch (e) { console.error(e); toast("No se pudo generar el PDF.","err"); }
};

// ─── Informe de IVA (para el gestor) ─────────────────────────────
export const buildIvaHTML = (rows, byRate, totals, label, company) => {
  rows = escObj(rows); company = escObj(company || {});
  const pc = company.primaryColor || "#1d6ef5";
  return `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Informe IVA ${label}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:Arial,sans-serif;color:#111;padding:36px;font-size:12px;line-height:1.5}
h1{font-size:22px;color:${pc}}h2{font-size:12px;text-transform:uppercase;letter-spacing:2px;color:#888;margin:22px 0 8px}
.sub{color:#666;margin-top:4px}table{width:100%;border-collapse:collapse}th{background:${pc};color:#fff;padding:7px 9px;font-size:10px;text-transform:uppercase;text-align:left}
td{padding:6px 9px;border-bottom:1px solid #e5e7eb;font-size:11px}.r{text-align:right}tr.tot td{font-weight:800;background:#f1f5f9;border-top:2px solid ${pc}}
.note{margin-top:20px;font-size:10px;color:#888}</style></head><body>
<h1>Informe de IVA repercutido — ${label}</h1>
<div class="sub">${company.name || ""} · NIF ${company.nif || "—"} · Generado el ${new Date().toLocaleDateString("es-ES")}</div>
<h2>Resumen por tipo de IVA</h2>
<table><thead><tr><th>Tipo</th><th class="r">Base imponible</th><th class="r">Cuota IVA</th></tr></thead><tbody>
${byRate.map((r) => `<tr><td>${r.rate}%</td><td class="r">${fmt(r.base)}</td><td class="r">${fmt(r.iva)}</td></tr>`).join("")}
<tr class="tot"><td>Total</td><td class="r">${fmt(totals.base)}</td><td class="r">${fmt(totals.iva)}</td></tr></tbody></table>
<h2>Detalle de facturas (${rows.length})</h2>
<table><thead><tr><th>Fecha</th><th>Número</th><th>Cliente</th><th>NIF</th><th class="r">Base</th><th class="r">IVA</th><th class="r">Total</th></tr></thead><tbody>
${rows.map((r) => `<tr><td>${fdate(r.date)}</td><td>${r.number}</td><td>${r.client}</td><td>${r.nif}</td><td class="r">${fmt(r.base)}</td><td class="r">${fmt(r.iva)}</td><td class="r">${fmt(r.total)}</td></tr>`).join("")}
<tr class="tot"><td colspan="4">Total</td><td class="r">${fmt(totals.base)}</td><td class="r">${fmt(totals.iva)}</td><td class="r">${fmt(totals.total)}</td></tr></tbody></table>
<div class="note">Solo incluye el IVA repercutido de las facturas emitidas. No incluye el IVA soportado (gastos) ni sustituye a la presentación del modelo 303.</div>
</body></html>`;
};
export const genIvaPDF = async (rows, byRate, totals, label, company) => {
  toast("Generando PDF…");
  try {
    downloadBlob(await htmlToPdfBlob(buildIvaHTML(rows, byRate, totals, label, company)), `informe-iva-${safeName(label)}.pdf`);
    toast("Informe descargado ✓", "ok");
  } catch (e) { console.error(e); toast("No se pudo generar el PDF.", "err"); }
};
