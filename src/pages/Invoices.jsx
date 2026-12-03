import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast, DraftBanner, DraftTag } from "../components/ui";
import { useDraft, useDrafts, clearDraft } from "../lib/drafts";
import { downloadCSV } from "../lib/csv";
import { ShareModal } from "../components/ShareModal";

// ─── INVOICES ─────────────────────────────────────────────────────────────────
const emptyInv=(num)=>({id:"",number:num,type:"invoice",clientId:"",date:new Date().toISOString().split("T")[0],dueDate:new Date(Date.now()+30*864e5).toISOString().split("T")[0],status:"pending",items:[],notes:""});
export const Invoices = ({invoices,setInvoices,clients,products,company,template,pushNotif}) => {
  const [modal,setModal]=useState(null);
  const [cur,setCur]=useState(null);
  const [lines,setLines]=useState([]);
  const [conf,setConf]=useState(null);
  const [q,setQ]=useState("");
  const editing=modal==="form"&&!!cur;
  const dKey=editing?`invoice:${cur.id||"new"}`:null;
  const draftAt=useDraft(dKey,{cur,lines},!!(cur&&(cur.clientId||lines.length||cur.notes)));
  const drafts=useDrafts("invoice");
  const duplicate=(d)=>{
    const {id:_i,createdAt:_c,...rest}=d;
    setInvoices(p=>[...p,{...rest,id:uid(),number:nextNum(invoices,pfx),status:"pending",date:new Date().toISOString().split("T")[0],dueDate:new Date(Date.now()+30*864e5).toISOString().split("T")[0],items:d.items.map(i=>({...i,id:uid()})),createdAt:new Date().toISOString()}]);
    toast("Duplicado como borrador nuevo ✔","ok");
  };
  const exportCSV=()=>downloadCSV("facturas.csv",["Número","Cliente","Empresa","Fecha","Vencimiento","Estado","Base","IVA","Total"],invoices.map(d=>{const cl=clients.find(x=>x.id===d.clientId);const k=calcDoc(d,cl?.hasIva!==false);return [d.number,cl?.name,cl?.company,fdate(d.date),fdate(d.dueDate),d.status==="paid"?"Pagada":d.status==="converted"?"Convertido":"Pendiente",k.subtotal.toFixed(2).replace(".",","),k.totalIva.toFixed(2).replace(".",","),k.total.toFixed(2).replace(".",",")];}));
  const [fs,setFs]=useState("all");
  const [shareDoc,setShareDoc]=useState(null);
  const pfx=template?.invoicePrefix||"FAC";
  const filt=invoices.filter(i=>{
    const c=clients.find(x=>x.id===i.clientId);
    return [i.number,c?.name,c?.company].some(f=>f?.toLowerCase().includes(q.toLowerCase()))
      &&(fs==="all"||i.status===fs);
  });
  const clientHasIva = cur ? (clients.find(c=>c.id===cur.clientId)?.hasIva!==false) : true;
  const save=()=>{
    if(!cur.clientId)return toast("Selecciona un cliente.");
    if(!lines.length)return toast("Añade al menos una línea.");
    const clean=lines.filter(l=>(l.name||"").trim()||l.price);
    if(!clean.length)return toast("Añade al menos una línea con descripción o precio.");
    clearDraft(dKey);
    const doc={...cur,items:clean};
    if(!doc.id) setInvoices(p=>[...p,{...doc,id:uid(),createdAt:new Date().toISOString()}]);
    else setInvoices(p=>p.map(i=>i.id===doc.id?doc:i));
    setModal(null);
  };
  return (
    <div className="page-in">
      <PageHdr title="Facturas" sub={`${invoices.filter(i=>i.status==="pending").length} pendientes`} icon="inv"
        actions={<><button className="btn btn-sec" onClick={exportCSV} disabled={!invoices.length}><IC n="dl" s={15}/>Exportar CSV</button><button className="btn btn-pri" onClick={()=>{setCur(emptyInv(nextNum(invoices,pfx)));setLines([]);setModal("form")}}><IC n="plus" s={15}/>Nueva Factura</button></>}/>
      {!editing&&<DraftBanner drafts={drafts} label={v=>(v.cur?.number||"")+(v.cur?.clientId&&clients.find(x=>x.id===v.cur.clientId)?" · "+clients.find(x=>x.id===v.cur.clientId).name:"")} onResume={d=>{setCur(d.value.cur);setLines(d.value.lines||[]);setModal("form")}} onDiscard={d=>clearDraft(d.key)}/>}
      <div className="card">
        <div style={{display:"flex",gap:10,marginBottom:18,flexWrap:"wrap"}}>
          <div style={{position:"relative",flex:1,minWidth:180}}>
            <span style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:"var(--txt3)"}}><IC n="search" s={15}/></span>
            <input style={{paddingLeft:36}} placeholder="Buscar factura..." value={q} onChange={e=>setQ(e.target.value)}/>
          </div>
          <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
            {[["all","Todas"],["pending","Pendientes"],["paid","Pagadas"]].map(([v,l])=>(
              <button key={v} className={`btn btn-sm ${fs===v?"btn-pri":"btn-sec"}`} onClick={()=>setFs(v)}>{l}</button>
            ))}
          </div>
        </div>
        {filt.length===0?<div className="empty"><div className="ico">🧾</div><h3>Sin facturas</h3></div>:(
          <div className="tbl-wrap"><table>
            <thead><tr><th>Número</th><th>Cliente</th><th className="hide-mobile">Fecha</th><th>Estado</th><th style={{textAlign:"right"}}>Total</th><th>Acciones</th></tr></thead>
            <tbody>{filt.map(inv=>{
              const c=clients.find(x=>x.id===inv.clientId);
              const cal=calcDoc(inv,c?.hasIva!==false);
              const ov=inv.status==="pending"&&new Date(inv.dueDate)<new Date();
              return <tr key={inv.id}>
                <td style={{color:"var(--pri)",fontWeight:700,fontFamily:"monospace",fontSize:12}}>{inv.number}</td>
                <td><div style={{fontWeight:600}}>{c?.name||"—"}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c?.company}</div></td>
                <td className="hide-mobile" style={{color:ov?"var(--err)":"var(--txt2)",fontSize:12}}>{fdate(inv.dueDate)}{ov?" ⚠":""}</td>
                <td><button onClick={()=>setInvoices(p=>p.map(i=>i.id===inv.id?{...i,status:i.status==="paid"?"pending":"paid"}:i))}><span className={`bdg bdg-${inv.status}`}>{inv.status==="paid"?"Pagada":"Pendiente"}</span></button></td>
                <td style={{textAlign:"right",fontWeight:800,color:inv.status==="paid"?"var(--ok)":"var(--warn)"}}>{fmt(cal.total)}</td>
                <td><div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                  <button className="ico-btn" onClick={()=>{setCur({...inv});setLines(inv.items.map(i=>({...i,id:i.id||uid()})));setModal("form")}}><IC n="edit" s={14}/></button>
                  <button className="ico-btn" onClick={()=>duplicate(inv)} title="Duplicar"><IC n="copy" s={14}/></button>
                  <button className="ico-btn" onClick={()=>{genPDF(inv,c,company,template,"invoice");pushNotif&&pushNotif(`📄 Factura ${inv.number} descargada`,"📄");}} title="Descargar PDF"><IC n="pdf" s={14}/></button>
                  <button className="share-btn" onClick={()=>setShareDoc({doc:inv,client:c})} title="Compartir">↑ Enviar</button>
                  {ov&&<button className="share-btn" style={{color:"var(--warn)"}} onClick={()=>setShareDoc({doc:inv,client:c,reminder:true})} title="Recordar pago por WhatsApp o email">🔔 Recordar</button>}
                  <button className="ico-btn err" onClick={()=>setConf(inv.id)}><IC n="del" s={14}/></button>
                </div></td>
              </tr>;
            })}</tbody>
          </table></div>
        )}
      </div>
      {modal==="form"&&cur&&(
        <Modal title={<>{cur.id?`Editar ${cur.number}`:"Nueva Factura"}<DraftTag at={draftAt}/></>} onClose={()=>setModal(null)} onSave={save} wide>
          <div className="fgrid" style={{marginBottom:18}}>
            <div><label>Número</label><input value={cur.number} onChange={e=>setCur(p=>({...p,number:e.target.value}))}/></div>
            <div><label>Cliente *</label><select value={cur.clientId} onChange={e=>setCur(p=>({...p,clientId:e.target.value}))}><option value="">— Seleccionar —</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}{c.company?` (${c.company})`:""}</option>)}</select></div>
            <div><label>Fecha</label><input type="date" value={cur.date} onChange={e=>setCur(p=>({...p,date:e.target.value}))}/></div>
            <div><label>Vencimiento</label><input type="date" value={cur.dueDate} onChange={e=>setCur(p=>({...p,dueDate:e.target.value}))}/></div>
            <div><label>Estado</label><select value={cur.status} onChange={e=>setCur(p=>({...p,status:e.target.value}))}><option value="pending">Pendiente</option><option value="paid">Pagada</option></select></div>
          </div>
          <div className="divider"/>
          <h3 style={{fontSize:13,marginBottom:12}}>Líneas de factura</h3>
          <DocLines items={lines} setItems={setLines} products={products} hasIva={clientHasIva}/>
          <div className="divider"/>
          <div><label>Notas / Observaciones</label><textarea value={cur.notes} onChange={e=>setCur(p=>({...p,notes:e.target.value}))} rows={2} placeholder="Ej: Gracias por su confianza. Pago a 30 días."/></div>
        </Modal>
      )}
      {conf&&<Confirm msg="¿Eliminar esta factura?" onOk={()=>{setInvoices(p=>p.filter(i=>i.id!==conf));setConf(null)}} onCancel={()=>setConf(null)}/>}
      {shareDoc&&<ShareModal doc={shareDoc.doc} client={shareDoc.client} company={company} template={template} type="invoice" reminder={shareDoc.reminder} onClose={()=>setShareDoc(null)} pushNotif={pushNotif}/>}
    </div>
  );
};

