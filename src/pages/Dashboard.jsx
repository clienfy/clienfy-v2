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
    const now=new Date(), m=[];
    for(let i=11;i>=0;i--){
      const d=new Date(now.getFullYear(),now.getMonth()-i,1);
      const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
      let fact=0,cob=0;
      invoices.forEach(inv=>{
        if((inv.date||"").slice(0,7)!==key)return;
        const c=clients.find(x=>x.id===inv.clientId);
        const t=calcDoc(inv,c?.hasIva!==false).total;
        fact+=t; if(inv.status==="paid")cob+=t;
      });
      m.push({month:d.toLocaleString("es-ES",{month:"short"}),year:d.getFullYear(),fact,cob});
    }
    return m;
  },[invoices,clients]);
  const mx=Math.max(...monthly.map(m=>m.fact),1);
  const sumFact=monthly.reduce((s,m)=>s+m.fact,0), sumCob=monthly.reduce((s,m)=>s+m.cob,0);
  const bestMonth=monthly.reduce((b,m)=>m.fact>b.fact?m:b,monthly[0]);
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
            <div className="card navcard" style={{textAlign:"center",padding:"22px 16px"}}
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
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:10,marginBottom:16}}>
          <h3 style={{fontSize:14,display:"flex",alignItems:"center",gap:8}}><IC n="chart" s={16} c="var(--pri)"/>Ingresos — últimos 12 meses</h3>
          <div style={{display:"flex",gap:14,fontSize:11,color:"var(--txt2)",alignItems:"center"}}>
            <span><i style={{display:"inline-block",width:10,height:10,borderRadius:3,background:"var(--sur3,#334)",marginRight:5,border:"1px solid var(--bdr)"}}/>Facturado</span>
            <span><i style={{display:"inline-block",width:10,height:10,borderRadius:3,background:"var(--ok)",marginRight:5}}/>Cobrado</span>
          </div>
        </div>
        <div style={{display:"flex",gap:18,marginBottom:14,flexWrap:"wrap",fontSize:12,color:"var(--txt2)"}}>
          <span>Facturado: <b style={{color:"var(--txt)"}}>{fmt(sumFact)}</b></span>
          <span>Cobrado: <b style={{color:"var(--ok)"}}>{fmt(sumCob)}</b></span>
          {bestMonth.fact>0&&<span>Mejor mes: <b style={{color:"var(--txt)",textTransform:"capitalize"}}>{bestMonth.month} {bestMonth.year}</b> ({fmt(bestMonth.fact)})</span>}
        </div>
        <div style={{display:"flex",alignItems:"flex-end",gap:6,height:150}}>
          {monthly.map((m,i)=>(
            <div key={i} title={`${m.month} ${m.year}
Facturado: ${fmt(m.fact)}
Cobrado: ${fmt(m.cob)}`} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-end",height:"100%",gap:5,minWidth:0}}>
              <div style={{display:"flex",alignItems:"flex-end",gap:2,width:"100%",height:"100%",justifyContent:"center"}}>
                <div style={{flex:1,maxWidth:16,height:`${m.fact>0?Math.max(m.fact/mx*100,3):1}%`,background:m.fact>0?"var(--pri)":"var(--bdr)",borderRadius:"4px 4px 0 0",opacity:.85}}/>
                <div style={{flex:1,maxWidth:16,height:`${m.cob>0?Math.max(m.cob/mx*100,3):1}%`,background:m.cob>0?"var(--ok)":"var(--bdr)",borderRadius:"4px 4px 0 0"}}/>
              </div>
              <div style={{fontSize:10,color:"var(--txt3)",textTransform:"capitalize"}}>{m.month}</div>
            </div>
          ))}
        </div>
        <p style={{fontSize:10,color:"var(--txt3)",marginTop:8}}>Pasa el ratón por una barra para ver los importes. Se cuenta por fecha de factura.</p>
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

