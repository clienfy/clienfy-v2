import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast } from "../components/ui";

// ─── SEARCH RESULTS OVERLAY ──────────────────────────────────────────────────
export const SearchOverlay = ({q, clients, invoices, quotes, onNav, onClose}) => {
  if (!q.trim()) return null;
  const ql = q.toLowerCase();
  const foundClients = clients.filter(c => [c.name,c.company,c.email,c.nif].some(f=>f?.toLowerCase().includes(ql))).slice(0,4);
  const foundInv = invoices.filter(i => {
    const c = clients.find(x=>x.id===i.clientId);
    return [i.number, c?.name, c?.company].some(f=>f?.toLowerCase().includes(ql));
  }).slice(0,4);
  const foundQt = quotes.filter(x => {
    const c = clients.find(y=>y.id===x.clientId);
    return [x.number, c?.name].some(f=>f?.toLowerCase().includes(ql));
  }).slice(0,3);
  const total = foundClients.length + foundInv.length + foundQt.length;
  if (total === 0) return (
    <div className="search-overlay-panel" style={{position:"absolute",top:"calc(100% + 8px)",left:"50%",transform:"translateX(-50%)",width:360,background:"var(--bg2)",border:"1px solid var(--bdr)",borderRadius:14,padding:"20px",textAlign:"center",boxShadow:"0 8px 32px rgba(0,0,0,.3)",zIndex:999,animation:"mIn .18s ease"}}>
      <div style={{fontSize:28,marginBottom:8}}>🔍</div>
      <p style={{color:"var(--txt3)",fontSize:13}}>Sin resultados para "<strong style={{color:"var(--txt)"}}>{q}</strong>"</p>
    </div>
  );
  return (
    <div className="search-overlay-panel" style={{position:"absolute",top:"calc(100% + 8px)",left:"50%",transform:"translateX(-50%)",width:380,maxWidth:"95vw",background:"var(--bg2)",border:"1px solid var(--bdr)",borderRadius:14,overflow:"hidden",boxShadow:"0 8px 32px rgba(0,0,0,.3)",zIndex:999,animation:"mIn .18s ease"}}>
      {foundClients.length>0&&<>
        <div style={{padding:"10px 14px 4px",fontSize:10,fontWeight:700,color:"var(--txt3)",textTransform:"uppercase",letterSpacing:"1px"}}>Clientes</div>
        {foundClients.map(c=>(
          <button key={c.id} onClick={()=>{onNav("clients");onClose();}} style={{display:"flex",alignItems:"center",gap:10,width:"100%",padding:"10px 14px",background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",transition:"var(--tr)"}}
            onMouseEnter={e=>e.currentTarget.style.background="var(--sur2)"}
            onMouseLeave={e=>e.currentTarget.style.background="none"}>
            <div style={{width:30,height:30,borderRadius:"50%",background:"var(--pri-bg)",color:"var(--pri)",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:800,fontSize:12,flexShrink:0}}>{c.name.charAt(0)}</div>
            <div><div style={{fontSize:13,fontWeight:600,color:"var(--txt)"}}>{c.name}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c.company||c.email}</div></div>
          </button>
        ))}
      </>}
      {foundInv.length>0&&<>
        <div style={{padding:"10px 14px 4px",fontSize:10,fontWeight:700,color:"var(--txt3)",textTransform:"uppercase",letterSpacing:"1px",borderTop:foundClients.length>0?"1px solid var(--bdr)":"none"}}>Facturas</div>
        {foundInv.map(inv=>{
          const c=clients.find(x=>x.id===inv.clientId);
          const cal=calcDoc(inv,c?.hasIva!==false);
          return <button key={inv.id} onClick={()=>{onNav("invoices");onClose();}} style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"10px 14px",background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",transition:"var(--tr)"}}
            onMouseEnter={e=>e.currentTarget.style.background="var(--sur2)"}
            onMouseLeave={e=>e.currentTarget.style.background="none"}>
            <div><div style={{fontSize:13,fontWeight:700,color:"var(--pri)",fontFamily:"monospace"}}>{inv.number}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c?.name}</div></div>
            <span style={{fontWeight:800,fontSize:12,color:inv.status==="paid"?"var(--ok)":"var(--warn)"}}>{fmt(cal.total)}</span>
          </button>;
        })}
      </>}
      {foundQt.length>0&&<>
        <div style={{padding:"10px 14px 4px",fontSize:10,fontWeight:700,color:"var(--txt3)",textTransform:"uppercase",letterSpacing:"1px",borderTop:"1px solid var(--bdr)"}}>Presupuestos</div>
        {foundQt.map(qt=>{
          const c=clients.find(x=>x.id===qt.clientId);
          const cal=calcDoc(qt,c?.hasIva!==false);
          return <button key={qt.id} onClick={()=>{onNav("quotes");onClose();}} style={{display:"flex",alignItems:"center",justifyContent:"space-between",width:"100%",padding:"10px 14px",background:"none",border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",transition:"var(--tr)"}}
            onMouseEnter={e=>e.currentTarget.style.background="var(--sur2)"}
            onMouseLeave={e=>e.currentTarget.style.background="none"}>
            <div><div style={{fontSize:13,fontWeight:700,color:"var(--acc)",fontFamily:"monospace"}}>{qt.number}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c?.name}</div></div>
            <span style={{fontWeight:800,fontSize:12,color:"var(--acc)"}}>{fmt(cal.total)}</span>
          </button>;
        })}
      </>}
      <div style={{padding:"8px 14px",borderTop:"1px solid var(--bdr)",fontSize:11,color:"var(--txt3)",textAlign:"center"}}>{total} resultado{total!==1?"s":""}</div>
    </div>
  );
};

