// Restaurar una copia (.json): AÑADE lo que falta y, si se pide, sobrescribe los que ya existen (mismo id).
// Nunca borra nada de lo que hay ahora.
const KEYS = ["clients", "products", "invoices", "quotes"];

export const validateBackup = (b) => {
  if (!b || typeof b !== "object" || Array.isArray(b)) return "El archivo no es una copia de Clienfy.";
  if (!KEYS.some((k) => Array.isArray(b[k]))) return "No contiene clientes, productos, facturas ni presupuestos.";
  for (const k of KEYS) if (b[k] !== undefined && !Array.isArray(b[k])) return `El apartado «${k}» no tiene el formato correcto.`;
  return null;
};

export const planRestore = (current, backup, overwrite) => {
  const out = {}, stats = {};
  for (const k of KEYS) {
    const cur = current[k] || [], inc = (backup[k] || []).filter((x) => x && typeof x === "object" && x.id);
    const ids = new Map(cur.map((x) => [x.id, x]));
    let added = 0, replaced = 0;
    const merged = cur.map((x) => {
      const nx = inc.find((y) => y.id === x.id);
      if (nx && overwrite && JSON.stringify(nx) !== JSON.stringify(x)) { replaced++; return nx; }
      return x;
    });
    for (const x of inc) if (!ids.has(x.id)) { merged.push(x); added++; }
    out[k] = merged; stats[k] = { added, replaced, inFile: inc.length };
  }
  return { out, stats };
};
