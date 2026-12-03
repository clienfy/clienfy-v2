// Asistente de presupuestos: interpreta el mensaje de un cliente SIN enviarlo a ningún servidor.
// Todo ocurre en tu navegador con reglas (no es un modelo de IA): reconoce al cliente, separa los trabajos,
// detecta cantidades y propone precios a partir de tus productos y de tus presupuestos/facturas anteriores.

export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const STOP = new Set(("de del la el los las un una unos unas y e o u para por con sin en a al que me mi mis se su sus quiero queria quisiera querria necesito necesitaria necesitamos " +
  "busco hola buenos buenas dias tardes noches favor gracias presupuesto presupuestos precio precios cuanto costaria cuesta saludos saludo muy poder podria podrias hacer hacerme " +
  "pasarme pasar mandar enviar enviarme tengo tener algo lo es son ser si no mas como este esta estos estas ese esa otro otra tambien ademas todo toda todas todos " +
  "habria posible gustaria interesa interesaria pedir pedirle solicitar solicito vez cliente trabajo trabajos obra").split(" "));

const stem = (t) => { if (t.length > 4) t = t.replace(/(es|s)$/, ""); if (t.length > 4) t = t.replace(/[ao]$/, "o"); return t; };
export const toks = (s) => norm(s).replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((t) => t.length > 2 && !STOP.has(t) && !/^\d+$/.test(t)).map(stem);

const WORK = ("puerta ventana armario mueble cocina frente mesa silla cama escritorio estanteria barnizar barniz barnizado lacar lacado lacada pintar pintura zocalo rodapie tarima parquet " +
  "suelo escalera barandilla baranda persiana contraventana techo pared banco cabecero comoda aparador vitrina balda estante tablero encimera cajonera vestidor galeria reparar " +
  "instalar colocar montar cambiar restaurar decapar lijar tapizar cristal moldura friso listones lama cajon bisagra tirador herraje mochet marco hoja").split(" ").map(stem);

const NUMW = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20 };
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const FILLER = /^(?:hola[ ,]*|buenos dias[ ,]*|buenas tardes[ ,]*|buenas[ ,]*|buenas noches[ ,]*|por favor[ ,]*|quer(?:ia|iamos|emos)|quisiera|necesito|necesitaria|necesitamos|me gustaria|nos gustaria|busco|quiero|queremos|te pido|le pido|pasarme(?: un)? presupuesto (?:de|para)|(?:un )?presupuesto (?:de|para)|cuanto (?:me )?(?:costaria|cuesta|costaria)|(?:tambien|ademas)[ ,]*|y )+/;

// ───── detección de datos de contacto
export const findPhone = (t) => (String(t).match(/(?:\+?34[\s.-]?)?([6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3}|[6789]\d{2}[\s.-]?\d{2}[\s.-]?\d{2}[\s.-]?\d{2})/) || [])[1]?.replace(/\D/g, "") || "";
export const findEmail = (t) => (String(t).match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [])[0] || "";

const NAME_RX = /(?:soy|me llamo|mi nombre es|le escribe|te escribe|os escribe|habla|le saluda|te saluda)\s+(?:la |el )?([A-ZÁÉÍÓÚÑ][\p{L}'-]+(?:\s+[A-ZÁÉÍÓÚÑ][\p{L}'-]+){0,3})/u;
export const findIntroName = (text) => {
  const m = String(text).match(NAME_RX);
  if (m) return m[1].trim();
  // firma: última línea corta con mayúsculas ("Un saludo,\nMarta García")
  const lines = String(text).split(/\n/).map((l) => l.trim()).filter(Boolean);
  const last = lines[lines.length - 1] || "";
  if (lines.length > 1 && /^[A-ZÁÉÍÓÚÑ][\p{L}'-]+(?:\s+[A-ZÁÉÍÓÚÑ][\p{L}'-]+){0,3}$/u.test(last) && !/^(gracias|saludos|un saludo|hasta)/i.test(last)) return last;
  return "";
};

// ───── fechas
export const findDeadline = (text) => {
  const t = norm(text);
  let m = t.match(/(\d{1,2})\s*(?:de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)(?:\s*(?:de\s+)?(\d{4}))?/);
  const now = new Date();
  if (m) {
    const mo = MONTHS.indexOf(m[2]); let y = m[3] ? +m[3] : now.getFullYear();
    let d = new Date(y, mo, +m[1]);
    if (!m[3] && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d = new Date(y + 1, mo, +m[1]);
    return iso(d);
  }
  m = t.match(/(?:para el|antes del|hasta el|el)\s+(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?/);
  if (m) {
    let y = m[3] ? +m[3] : now.getFullYear(); if (y < 100) y += 2000;
    const d = new Date(y, +m[2] - 1, +m[1]);
    if (!isNaN(d)) return iso(d);
  }
  return "";
};
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// ───── cliente
export const matchClients = (text, clients) => {
  const msg = norm(text), msgTok = new Set(toks(text)), digits = String(text).replace(/\D/g, "");
  const intro = findIntroName(text), introTok = new Set(toks(intro));
  const email = findEmail(text).toLowerCase();
  return clients.map((c) => {
    let score = 0; const why = [];
    const name = norm(c.name || "").trim();
    if (name.length > 3 && msg.includes(name)) { score += 8; why.push("nombre completo"); }
    const nt = toks(c.name || "").filter((t) => !WORK.includes(t));
    const hit = nt.filter((t) => msgTok.has(t));
    if (hit.length) { score += hit.length * 2; why.push(`nombre (${hit.join(" ")})`); }
    const introHit = nt.filter((t) => introTok.has(t));
    if (introHit.length) { score += introHit.length * 2.5; why.push("se presenta"); }
    const ct = toks(c.company || "").filter((t) => !WORK.includes(t) && msgTok.has(t));
    if (ct.length) { score += Math.min(ct.length, 2) * 1.5; why.push("empresa"); }
    const ph = String(c.phone || "").replace(/\D/g, "").slice(-9);
    if (ph.length === 9 && digits.includes(ph)) { score += 10; why.push("teléfono"); }
    if (email && c.email && c.email.toLowerCase() === email) { score += 10; why.push("email"); }
    return { client: c, score, why };
  }).filter((x) => x.score >= 2).sort((a, b) => b.score - a.score).slice(0, 4);
};

// ───── trabajos del mensaje
const looksLikeWork = (seg, extra) => {
  const t = toks(seg);
  return t.some((x) => WORK.includes(x)) || (extra && t.some((x) => extra.has(x)));
};
const getQty = (seg) => {
  const s = norm(seg);
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(m2|m²|metros cuadrados)/);
  if (m) return { qty: parseFloat(m[1].replace(",", ".")), unit: "m²", measured: true };
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(ml|metros lineales|metros|m)\b/);
  if (m && /(zocalo|rodapie|moldura|friso|barandilla|lista|perfil|encimera|tira)/.test(s)) return { qty: parseFloat(m[1].replace(",", ".")), unit: "m", measured: true };
  m = s.match(/(?:^|[\s(])x\s*(\d+)\b|\b(\d+)\s*(?:uds?|unidades|piezas)\b/);
  if (m) return { qty: +(m[1] || m[2]), unit: "" };
  m = s.match(/^\W*(\d+)\s+(?=[a-z])(?!(?:de|del|cm|mm|m|euros?|€)\b)/) || s.match(/(?:necesito|quiero|queremos|necesitamos|para|son|unas?)\s+(\d+)\s+(?=[a-z])(?!(?:cm|mm|m|euros?|de enero|de febrero|de marzo|de abril|de mayo|de junio|de julio|de agosto)\b)/);
  if (m) return { qty: +m[1], unit: "" };
  m = s.match(/(?:^|\s)(un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte)\s+(?=[a-z])/);
  if (m) return { qty: NUMW[m[1]], unit: "" };
  return { qty: 1, unit: "" };
};
const CUT_TAIL = /(?:\s+y\s+|[\s,]+)?(?:mi (?:telefono|movil|numero|email|correo)|mi tel|gracias|saludos|un saludo|lo necesit|lo quer|para el \d|para finales|para principios|antes del|\(?\d+\s*(?:uds?|unidades)\b\)?).*$/i;
const CUT_HEAD = /^.*?\b(?:precio|presupuesto|coste|costo|cuesta|costaria|cobrais|cobras)\s+(?:de|para|por)\s+|^.*?\b(?:podeis|podrias|podriais|puedes|pueden|podria)\s+(?:hacer(?:me)?|fabricar|realizar|poner|montar|barnizar|lacar|pintar)\s+|^.*?\b(?:quiero|queremos|necesito|necesitamos|necesitaria|quisiera|querria|queria|me gustaria|nos gustaria|busco)\s+/i;
const cleanDesc = (seg) => {
  let s = seg.replace(/\s+/g, " ").trim().replace(/^[\s\-–•*·\d.)]+(?=[\p{L}])/u, "");
  const m = norm(s).match(CUT_HEAD);
  if (m && m[0].length < s.length - 3 && norm(s).length === s.length) s = s.slice(m[0].length).trim();
  s = s.replace(CUT_TAIL, "");
  for (let i = 0; i < 3; i++) { const f = norm(s).match(FILLER); if (f && f[0].length && norm(s).length === s.length) s = s.slice(f[0].length).trim(); }
  s = s.replace(/^(?:x\s*)?\d+\s*(?:uds?\.?|unidades|x)?\s+(?=\p{L})/iu, "")
    .replace(/^(?:un|una|uno|unos|unas|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(?=\p{L})/iu, "")
    .replace(/[.,;:!?\s]+$/, "").trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
};

// ───── precio escrito por el cliente («40€», «50 euros», «€45», «1.250,50 €» o un número al final de la línea)
const money = (str) => {
  let s = String(str).replace(/\s/g, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
};
const NUM = "(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)";
const EUR_RX = new RegExp(`${NUM}\\s*(?:€|euros?\\b|eur\\b)|€\\s*${NUM}`, "i");
const TAIL_NUM_RX = new RegExp(`(?:^|\\s)${NUM}\\s*$`);
export const takePrice = (part) => {
  let m = part.match(EUR_RX), how = "euro";
  const looksPhone = /(?:tel|movil|móvil|whats|llam|contact|numero|número)/i.test(part) || /\d[\s.-]\d{2,}\s*$/.test(part) || /\d{9}\s*$/.test(part);
  if (!m && !looksPhone && /\p{L}\S*\s+\d/u.test(part)) { m = part.match(TAIL_NUM_RX); how = "final"; }
  if (!m) return null;
  const price = money(m[1] ?? m[2]);
  if (!(price > 0)) return null;
  const n = norm(part);
  let rest = part.replace(m[0], " ").replace(/\s+/g, " ").trim();
  for (let i = 0; i < 4; i++) rest = rest.replace(/\s(?:a|por|de|cada una?|c\/u|la unidad|por unidad|en total|total|la pieza)\s*$/, "");
  return { price, rest, how, total: /\b(?:en total|total|todo junto)\b/.test(n), each: /\b(?:cada|c\/u|la unidad|por unidad|la pieza)\b/.test(n) };
};

const splitParts = (seg, extra) => {
  // separa «puertas, ventanas y armario» en trabajos distintos sin partir «puerta de haya y sapely»
  const raw = seg.split(/,\s+|\s+y\s+|\s+e\s+/i);
  const out = [];
  for (const p of raw) {
    const startsQty = /^\s*(?:\d+|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/i.test(norm(p));
    if (/^\s*(?:gracias|saludos|un saludo|hasta|atentamente)/i.test(norm(p))) continue;
    if (out.length && !(looksLikeWork(p, extra) && (startsQty || WORK.includes(toks(p)[0])))) out[out.length - 1] += " y " + p;
    else out.push(p);
  }
  return out;
};

export const extractLines = (text, { products = [], history = [] } = {}) => {
  const extra = new Set([...products.flatMap((p) => toks(p.name)), ...history.flatMap((h) => toks(h.name))]);
  const segs = String(text).replace(/\r/g, "\n").split(/\n+|;|•|·|(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const lines = [];
  for (const seg of segs) {
    if (/^(hola|buenos|buenas|gracias|un saludo|saludos|atentamente|hasta)\b/i.test(norm(seg)) && !looksLikeWork(seg, extra)) continue;
    for (const part of splitParts(seg, extra)) {
      const tp = takePrice(part);
      if (!looksLikeWork(part, extra) && !(tp && tp.how === "euro")) continue;
      const body = tp ? tp.rest : part;
      const q = getQty(body);
      let desc = cleanDesc(body);
      if (q.measured) desc = desc.replace(/\d+(?:[.,]\d+)?\s*(?:m2|m²|metros cuadrados|metros lineales|metros|ml|m)\s*(?:de\s+)?/i, "").replace(/\s+/g, " ").trim();
      desc = desc.replace(/^(?:de|del)\s+/i, "");
      if (!desc) continue;
      if (q.unit) desc = `${desc.charAt(0).toUpperCase() + desc.slice(1)} (${q.unit})`;
      let suggest = suggestPrice(desc, products, history);
      if (tp) {
        const unit = tp.total && q.qty > 1 ? Math.round((tp.price / q.qty) * 100) / 100 : tp.price;
        const why = tp.how === "final" ? "número al final de la línea tomado como precio, revísalo"
          : tp.total && q.qty > 1 ? `${tp.price} € en total entre ${q.qty} unidades`
          : q.qty > 1 && !tp.each ? "lo he tomado como precio por unidad; si era el total, corrígelo"
          : "";
        suggest = { price: unit, iva: suggest?.iva, productId: suggest?.productId || "", name: suggest?.name, confidence: 1,
          from: `el mensaje del cliente${why ? ` (${why})` : ""}` };
      }
      lines.push({ source: part.trim(), desc: desc.charAt(0).toUpperCase() + desc.slice(1), qty: q.qty, suggest });
    }
  }
  return lines;
};

// ───── precio sugerido: producto del catálogo o último precio usado en un documento anterior
export const suggestPrice = (desc, products, history) => {
  const t = new Set(toks(desc));
  if (!t.size) return null;
  const score = (name) => {
    const n = toks(name); if (!n.length) return 0;
    const inter = n.filter((x) => t.has(x)).length;
    return inter / Math.max(t.size, n.length) + (inter >= 2 ? 0.15 : 0);
  };
  let best = null;
  for (const p of products.filter((x) => x.active !== false)) {
    const s = score(p.name) + 0.05;
    if (s >= 0.6 && (!best || s > best.s)) best = { s, price: Number(p.price) || 0, iva: p.iva, name: p.name, productId: p.id, from: `producto «${p.name}»` };
  }
  for (const h of history) { // history viene ordenado del más reciente al más antiguo
    const s = score(h.name);
    if (s >= 0.6 && Number(h.price) > 0 && (!best || s > best.s + 0.0001)) best = { s, price: Number(h.price), iva: h.iva, name: h.name, from: `${h.doc} («${h.name}»)` };
  }
  return best && { price: best.price, iva: best.iva, productId: best.productId || "", from: best.from, name: best.name, confidence: best.s };
};

export const buildHistory = (quotes = [], invoices = []) =>
  [...quotes, ...invoices]
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
    .flatMap((d) => (d.items || []).filter((i) => i.name && Number(i.price) > 0).map((i) => ({ name: i.name, price: i.price, iva: i.iva, doc: d.number || "documento anterior" })));

export const interpretMessage = (text, { clients = [], products = [], quotes = [], invoices = [] } = {}) => {
  const history = buildHistory(quotes, invoices);
  return {
    candidates: matchClients(text, clients),
    introName: findIntroName(text),
    phone: findPhone(text),
    email: findEmail(text),
    deadline: findDeadline(text),
    lines: extractLines(text, { products, history }),
  };
};
