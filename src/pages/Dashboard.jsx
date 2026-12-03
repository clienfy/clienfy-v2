import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast } from "../components/ui";
import { ShareModal } from "../components/ShareModal";

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
export const Dashboard = ({clients,products,invoices,quotes,onNav}) => {
  const totalCobrado = invoices.filter(i=>i.status==="paid").reduce((s,inv)=>{
    const c=clients.find(x=>x.id===inv.clientId);
    return s+calcDoc(inv,c?.hasIva!==false).total;
  },0);
  const totalPendiente = invoices.filter(i=>i.status==="pending").reduce((s,inv)=>{
    const c=clients.find(x=>x.id===inv.clientId);
    return s+calcDoc(inv,c?.hasIva!==false).total;
  },0);
  const vencidas = invoices.filter(i=>i.status==="pending"&&i.dueDate&&new Date(i.dueDate)<new Date());
  const totalVencido = vencidas.reduce((s,inv)=>{const c=clients.find(x=>x.id===inv.clientId);return s+calcDoc(inv,c?.hasIva!==false).total},0);
  const topClients = useMemo(()=>{
    const m={};
    invoices.forEach(inv=>{const c=clients.find(x=>x.id===inv.clientId);if(!c)return;m[c.id]=(m[c.id]||0)+calcDoc(inv,c.hasIva!==false).total});
    return Object.entries(m).map(([id,t])=>({c:clients.find(x=>x.id===id),t})).sort((a,b)=>b.t-a.t).slice(0,5);
  },[invoices,clients]);
  const monthly = useMemo(()=>{
    const m=[];
    for(let i=5;i>=0;i--){
      const d=new Date(); d.setMonth(d.getMonth()-i);
      const rev=invoices.filter(inv=>{
        const id=new Date(inv.date);
        return id.getMonth()===d.getMonth()&&id.getFullYear()===d.getFullYear()&&inv.status==="paid";
      }).reduce((s,inv)=>{
        const c=clients.find(x=>x.id===inv.clientId);
        return s+calcDoc(inv,c?.hasIva!==false).total;
      },0);
      m.push({month:d.toLocaleString("es-ES",{month:"short"}),rev});
    }
    return m;
  },[invoices,clients]);
  const mx=Math.max(...monthly.map(m=>m.rev),1);
  const navCards=[
    {k:"clients",l:"Clientes",ico:"clients",n:clients.length,c:"--pri"},
    {k:"products",l:"Productos",ico:"prods",n:products.length,c:"--acc"},
    {k:"invoices",l:"Facturas",ico:"inv",n:invoices.length,c:"--ok"},
    {k:"quotes",l:"Presupuestos",ico:"qt",n:quotes.length,c:"--warn"},
  ];
  return (
    <div className="page-in">
      <PageHdr title="Dashboard" sub="Resumen general de tu negocio" icon="dash"/>
      <div className="stats4" style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:20}}>
        {navCards.map(card=>(
          <button key={card.k} onClick={()=>onNav(card.k)} style={{all:"unset",cursor:"pointer",display:"block"}}>
            <div className="card" style={{textAlign:"center",padding:"22px 16px"}}
              onMouseEnter={e=>{e.currentTarget.style.borderColor=`var(${card.c})`;e.currentTarget.style.transform="translateY(-2px)"}}
              onMouseLeave={e=>{e.currentTarget.style.borderColor="var(--bdr)";e.currentTarget.style.transform=""}}>
              <div style={{width:48,height:48,borderRadius:12,background:`var(${card.c}-bg)`,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 12px",color:`var(${card.c})`}}><IC n={card.ico} s={22}/></div>
              <div style={{fontSize:28,fontWeight:800,fontFamily:"var(--font-h)",lineHeight:1,marginBottom:4}}>{card.n}</div>
              <div style={{fontSize:11,color:"var(--txt2)",fontWeight:600,textTransform:"uppercase",letterSpacing:"1px"}}>{card.l}</div>
            </div>
          </button>
        ))}
      </div>
      <div className="stats4" style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:14,marginBottom:20}}>
        <StatCard label="Total Cobrado" value={fmt(totalCobrado)} icon="euro" color="--ok" sub="Facturas pagadas"/>
        <StatCard label="Pendiente" value={fmt(totalPendiente)} icon="warn" color="--warn" sub={`${invoices.filter(i=>i.status==="pending").length} facturas pendientes`}/>
        <StatCard label="Vencidas" value={fmt(totalVencido)} icon="warn" color="--err" sub={vencidas.length?`${vencidas.length} factura${vencidas.length>1?"s":""} fuera de plazo`:"Todo al día 🎉"}/>
        <StatCard label="Presupuestos" value={quotes.length} icon="qt" color="--acc" sub="En espera de aprobación"/>
      </div>
      <div className="card" style={{marginBottom:20}}>
        <h3 style={{fontSize:14,marginBottom:18,display:"flex",alignItems:"center",gap:8}}><IC n="chart" s={16} c="var(--pri)"/>Ingresos — Últimos 6 meses</h3>
        <div style={{display:"flex",alignItems:"flex-end",gap:10,height:120}}>
          {monthly.map((m,i)=>(
            <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
              <div style={{fontSize:10,color:"var(--txt2)",fontWeight:600,textAlign:"center"}}>{m.rev>0?fmt(m.rev).replace("€","").trim():"—"}</div>
              <div style={{width:"100%",borderRadius:"5px 5px 0 0",background:m.rev>0?"var(--pri)":"var(--sur2)",height:`${Math.max((m.rev/mx)*100,6)}px`,backgroundImage:m.rev>0?"linear-gradient(180deg,var(--pri2),var(--pri))":"none",boxShadow:m.rev>0?"0 3px 12px var(--pri-bdr)":"none",transition:"height .5s ease"}}/>
              <div style={{fontSize:10,color:"var(--txt3)",textTransform:"capitalize"}}>{m.month}</div>
            </div>
          ))}
        </div>
      </div>
      {topClients.length>0&&(
        <div className="card" style={{marginBottom:20}}>
          <h3 style={{fontSize:14,marginBottom:14,display:"flex",alignItems:"center",gap:8}}><IC n="clients" s={16} c="var(--pri)"/>Mejores clientes</h3>
          {topClients.map(({c,t},i)=>(
            <div key={c.id} style={{display:"flex",alignItems:"center",gap:12,padding:"9px 0",borderBottom:i<topClients.length-1?"1px solid var(--bdr)":"none"}}>
              <span style={{width:26,height:26,borderRadius:8,background:"var(--pri-bg)",color:"var(--pri)",display:"grid",placeItems:"center",fontSize:12,fontWeight:800}}>{i+1}</span>
              <div style={{flex:1,minWidth:0}}><div style={{fontWeight:600,fontSize:13}}>{c.name}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c.company}</div></div>
              <b>{fmt(t)}</b>
            </div>
          ))}
        </div>
      )}
      {invoices.filter(i=>i.status==="pending").length>0&&(
        <div className="card">
          <h3 style={{fontSize:14,marginBottom:14,display:"flex",alignItems:"center",gap:8}}><IC n="warn" s={16} c="var(--warn)"/>Facturas Pendientes</h3>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>Número</th><th>Cliente</th><th>Vencimiento</th><th style={{textAlign:"right"}}>Total</th></tr></thead>
              <tbody>
                {invoices.filter(i=>i.status==="pending").slice(0,5).map(inv=>{
                  const c=clients.find(x=>x.id===inv.clientId);
                  const cal=calcDoc(inv,c?.hasIva!==false);
                  const ov=new Date(inv.dueDate)<new Date();
                  return <tr key={inv.id}>
                    <td style={{color:"var(--pri)",fontWeight:700,fontFamily:"monospace"}}>{inv.number}</td>
                    <td>{c?.name||"—"}<span style={{color:"var(--txt3)",fontSize:11}}> · {c?.company}</span></td>
                    <td style={{color:ov?"var(--err)":"var(--txt2)",fontWeight:ov?700:400}}>{fdate(inv.dueDate)}{ov?" ⚠":""}</td>
                    <td style={{textAlign:"right",fontWeight:800,color:"var(--warn)"}}>{fmt(cal.total)}</td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

