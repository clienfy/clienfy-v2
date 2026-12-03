// Generación de PDF real en el navegador (sin diálogo de impresión ni HTML intermedio).
// Las librerías pesadas se cargan solo al pulsar «PDF» (import dinámico).
const A4 = { w: 595.28, h: 841.89 }; // puntos
const MARGIN = 22;

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const waitImages = (doc) =>
  Promise.all([...doc.images].map((im) => (im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))));
const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

export const htmlToPdfBlob = async (html) => {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const iframe = document.createElement("iframe");
  Object.assign(iframe.style, { position: "fixed", left: "-10000px", top: "0", width: "794px", height: "1123px", border: "0", opacity: "0", pointerEvents: "none" });
  document.body.appendChild(iframe);
  try {
    const doc = iframe.contentDocument;
    doc.open();
    doc.write(html.replace("</head>", "<style>.noprint{display:none!important}body{max-width:none!important;margin:0!important}</style></head>"));
    doc.close();
    await nextFrame();
    await withTimeout(doc.fonts?.ready ?? Promise.resolve(), 2500);
    await withTimeout(waitImages(doc), 3000);
    await nextFrame();

    const canvas = await html2canvas(doc.body, { scale: 2, backgroundColor: "#ffffff", useCORS: true, windowWidth: 794 });
    const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const contentW = A4.w - MARGIN * 2;
    const pageHpx = Math.floor(((A4.h - MARGIN * 2) / contentW) * canvas.width); // alto de cada página en px del canvas
    let y = 0, first = true;
    while (y < canvas.height) {
      const sliceH = Math.min(pageHpx, canvas.height - y);
      const slice = document.createElement("canvas");
      slice.width = canvas.width; slice.height = sliceH;
      const ctx = slice.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      if (!first) pdf.addPage();
      pdf.addImage(slice.toDataURL("image/jpeg", 0.92), "JPEG", MARGIN, MARGIN, contentW, (sliceH / canvas.width) * contentW);
      first = false; y += sliceH;
    }
    return pdf.output("blob");
  } finally {
    iframe.remove();
  }
};

export const downloadBlob = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};

export const safeName = (s) => String(s || "documento").replace(/[\/:*?"<>|]+/g, "-").replace(/\s+/g, "_");
