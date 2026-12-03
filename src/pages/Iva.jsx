import { useMemo, useState } from "react";
import { fmt, fdate, calcDoc } from "../lib/utils";
import { genIvaPDF } from "../lib/docs";
import { downloadCSV } from "../lib/csv";
import { IC, PageHdr } from "../components/ui";

const PERIODS = [["T1", "1.er trimestre (ene–mar)", 1, 3], ["T2", "2.º trimestre (abr–jun)", 4, 6], ["T3", "3.er trimestre (jul–sep)", 7, 9], ["T4", "4.º trimestre (oct–dic)", 10, 12], ["Y", "Año completo", 1, 12]];
const curQuarter = () => "T" + (Math.floor(new Date().getMonth() / 3) + 1);
const n2 = (n) => n.toFixed(2).replace(".", ",");

export const Iva = ({ invoices, clients, company }) => {
  const years = useMemo(() => {
    const s = new Set(invoices.map((i) => (i.date || "").slice(0, 4)).filter((y) => /^\d{4}$/.test(y)));
    s.add(String(new Date().getFullYear()));
    return [...s].sort().reverse();
  }, [invoices]);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [per, setPer] = useState(curQuarter());
  const [onlyPaid, setOnlyPaid] = useState(false);

  const [, plabel, m1, m2] = PERIODS.find((p) => p[0] === per);
  const label = per === "Y" ? `Año ${year}` : `${per.replace("T", "")}T ${year}`;

  const { rows, byRate, totals } = useMemo(() => {
    const rows = [], rates = {};
    invoices
      .filter((i) => (i.date || "").slice(0, 4) === year && (!onlyPaid || i.status === "paid"))
      .filter((i) => { const m = parseInt((i.date || "").slice(5, 7)); return m >= m1 && m <= m2; })
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
      .forEach((inv) => {
        const c = clients.find((x) => x.id === inv.clientId);
        const calc = calcDoc(inv, c?.hasIva !== false);
        calc.items.forEach((it) => {
          const rate = c?.hasIva === false ? 0 : Number(it.iva) || 0;
          rates[rate] = rates[rate] || { rate, base: 0, iva: 0 };
          rates[rate].base += it.base; rates[rate].iva += it.ivaAmt;
        });
        rows.push({ date: inv.date, number: inv.number, client: c?.name || "—", nif: c?.nif || "—", base: calc.subtotal, iva: calc.totalIva, total: calc.total, status: inv.status });
      });
    const totals = rows.reduce((t, r) => ({ base: t.base + r.base, iva: t.iva + r.iva, total: t.total + r.total }), { base: 0, iva: 0, total: 0 });
    return { rows, byRate: Object.values(rates).sort((a, b) => b.rate - a.rate), totals };
  }, [invoices, clients, year, m1, m2, onlyPaid]);

  const exportCSV = () => downloadCSV(`iva-${label.replace(/\s/g, "-")}.csv`,
    ["Fecha", "Número", "Cliente", "NIF", "Base", "IVA", "Total", "Estado"],
    rows.map((r) => [fdate(r.date), r.number, r.client, r.nif, n2(r.base), n2(r.iva), n2(r.total), r.status === "paid" ? "Pagada" : "Pendiente"]));

  return (
    <div className="page-in">
      <PageHdr title="IVA e informes" sub="IVA repercutido por trimestre, listo para tu gestor" icon="chart"
        actions={<>
          <button className="btn btn-sec" onClick={exportCSV} disabled={!rows.length}><IC n="dl" s={15} />Excel (CSV)</button>
          <button className="btn btn-pri" onClick={() => genIvaPDF(rows, byRate, totals, label, company)} disabled={!rows.length}><IC n="pdf" s={15} />PDF para el gestor</button>
        </>} />
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="fgrid">
          <div><label>Año</label><select value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select></div>
          <div><label>Periodo</label><select value={per} onChange={(e) => setPer(e.target.value)}>{PERIODS.map((p) => <option key={p[0]} value={p[0]}>{p[1]}</option>)}</select></div>
        </div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, cursor: "pointer", textTransform: "none", letterSpacing: 0 }}>
          <input type="checkbox" checked={onlyPaid} onChange={(e) => setOnlyPaid(e.target.checked)} style={{ width: "auto" }} />
          Contar solo facturas cobradas (por defecto cuentan todas las emitidas, por fecha de factura)
        </label>
      </div>

      <div className="stats4" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 16 }}>
        {[["Base imponible", totals.base, "var(--txt)"], ["IVA repercutido", totals.iva, "var(--pri)"], ["Total facturado", totals.total, "var(--ok)"]].map(([l, v, c]) => (
          <div key={l} className="card" style={{ textAlign: "center" }}>
            <div style={{ fontSize: 11, color: "var(--txt3)", textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>{l}</div>
            <div style={{ fontSize: 24, fontWeight: 800, color: c, marginTop: 6 }}>{fmt(v)}</div>
          </div>
        ))}
      </div>

      {byRate.length > 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, marginBottom: 12 }}>Desglose por tipo de IVA · {label}</h3>
          <div className="tbl-wrap"><table>
            <thead><tr><th>Tipo</th><th style={{ textAlign: "right" }}>Base imponible</th><th style={{ textAlign: "right" }}>Cuota</th></tr></thead>
            <tbody>{byRate.map((r) => <tr key={r.rate}><td><b>{r.rate}%</b></td><td style={{ textAlign: "right" }}>{fmt(r.base)}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(r.iva)}</td></tr>)}</tbody>
          </table></div>
        </div>
      )}

      <div className="card">
        <h3 style={{ fontSize: 14, marginBottom: 12 }}>Facturas del periodo ({rows.length})</h3>
        {rows.length === 0 ? <div className="empty"><div className="ico">🧾</div><h3>Sin facturas en este periodo</h3></div> : (
          <div className="tbl-wrap"><table>
            <thead><tr><th>Fecha</th><th>Número</th><th>Cliente</th><th className="hide-mobile">NIF</th><th style={{ textAlign: "right" }}>Base</th><th style={{ textAlign: "right" }}>IVA</th><th style={{ textAlign: "right" }}>Total</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.number + r.date}><td>{fdate(r.date)}</td><td style={{ fontFamily: "monospace", color: "var(--pri)", fontWeight: 700 }}>{r.number}</td><td>{r.client}</td><td className="hide-mobile">{r.nif}</td>
                <td style={{ textAlign: "right" }}>{fmt(r.base)}</td><td style={{ textAlign: "right" }}>{fmt(r.iva)}</td><td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(r.total)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      <p style={{ fontSize: 11, color: "var(--txt3)", marginTop: 12, lineHeight: 1.5 }}>
        Muestra el IVA repercutido (el de tus facturas emitidas). No incluye el IVA soportado de tus gastos ni sustituye al modelo 303: es la base para que tu gestor lo prepare.
      </p>
    </div>
  );
};
