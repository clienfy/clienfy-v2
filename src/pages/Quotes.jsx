import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast, DraftBanner, DraftTag } from "../components/ui";
import { useDraft, useDrafts, clearDraft } from "../lib/drafts";
import { downloadCSV } from "../lib/csv";
import { ShareModal } from "../components/ShareModal";

// ─── QUOTES ───────────────────────────────────────────────────────────────────
export const Quotes = ({onNav,quotes,setQuotes,invoices,setInvoices,clients,products,company,template,pushNotif}) => {
  const [modal,setModal]=useState(null);
  const [cur,setCur]=useState(null);
  const [lines,setLines]=useState([]);
  const [conf,setConf]=useState(null);
  const [q,setQ]=useState("");
  const editing=modal==="form"&&!!cur;
  const dKey=editing?`quote:${cur.id||"new"}`:null;
  const draftAt=useDraft(dKey,{cur,lines},!!(cur&&(cur.clientId||lines.length||cur.notes)));
  const drafts=useDrafts("quote");
  const duplicate=(d)=>{
    const {id:_i,createdAt:_c,...rest}=d;
    setQuotes(p=>[...p,{...rest,id:uid(),number:nextNum(quotes,pfx),status:"pending",date:new Date().toISOString().split("T")[0],dueDate:new Date(Date.now()+30*864e5).toISOString().split("T")[0],items:d.items.map(i=>({...i,id:uid()})),createdAt:new Date().toISOString()}]);
    toast("Duplicado como borrador nuevo ✔","ok");
  };
  const exportCSV=()=>downloadCSV("presupuestos.csv",["Número","Cliente","Empresa","Fecha","Vencimiento","Estado","Base","IVA","Total"],quotes.map(d=>{const cl=clients.find(x=>x.id===d.clientId);const k=calcDoc(d,cl?.hasIva!==false);return [d.number,cl?.name,cl?.company,fdate(d.date),fdate(d.dueDate),d.status==="paid"?"Pagada":d.status==="converted"?"Convertido":"Pendiente",k.subtotal.toFixed(2).replace(".",","),k.totalIva.toFixed(2).replace(".",","),k.total.toFixed(2).replace(".",",")];}));
  const [shareDoc,setShareDoc]=useState(null);
  const pfx=template?.quotePrefix||"PRE";
  const invPfx=template?.invoicePrefix||"FAC";
  const filt=quotes.filter(x=>{
    const c=clients.find(y=>y.id===x.clientId);
    return [x.number,c?.name,c?.company].some(f=>f?.toLowerCase().includes(q.toLowerCase()));
  });
  const clientHasIva = cur ? (clients.find(c=>c.id===cur.clientId)?.hasIva!==false) : true;
  const save=()=>{
    if(!cur.clientId||!lines.length)return toast("Selecciona cliente y añade líneas.");
    const clean=lines.filter(l=>(l.name||"").trim()||l.price);
    if(!clean.length)return toast("Añade al menos una línea con descripción o precio.");
    clearDraft(dKey);
    const doc={...cur,items:clean};
    if(!doc.id) setQuotes(p=>[...p,{...doc,id:uid(),createdAt:new Date().toISOString()}]);
    else setQuotes(p=>p.map(x=>x.id===doc.id?doc:x));
    setModal(null);
  };
  const convert=(quote)=>{
    const today=new Date().toISOString().split("T")[0];
    const due=new Date(Date.now()+30*864e5).toISOString().split("T")[0];
    const ni={...quote,id:uid(),number:nextNum(invoices,invPfx),type:"invoice",status:"pending",date:today,dueDate:due,fromQuote:quote.number,items:(quote.items||[]).map(i=>({...i,id:uid()})),createdAt:new Date().toISOString()};
    delete ni.convertedTo;
    setInvoices(p=>[...p,ni]);
    setQuotes(p=>p.map(x=>x.id===quote.id?{...x,status:"converted",convertedTo:ni.number}:x));
    toast(`✅ Factura ${ni.number} creada con los datos del presupuesto`,"ok");
    onNav&&onNav("invoices");
  };
  return (
    <div className="page-in">
      <PageHdr title="Presupuestos" sub={`${quotes.length} presupuestos`} icon="qt"
        actions={<><button className="btn btn-sec" onClick={exportCSV} disabled={!quotes.length}><IC n="dl" s={15}/>Exportar CSV</button><button className="btn btn-pri" onClick={()=>{setCur({id:"",number:nextNum(quotes,pfx),type:"quote",clientId:"",date:new Date().toISOString().split("T")[0],dueDate:new Date(Date.now()+30*864e5).toISOString().split("T")[0],status:"pending",items:[],notes:""});setLines([]);setModal("form")}}><IC n="plus" s={15}/>Nuevo</button></>}/>
      {!editing&&<DraftBanner drafts={drafts} label={v=>(v.cur?.number||"")+(v.cur?.clientId&&clients.find(x=>x.id===v.cur.clientId)?" · "+clients.find(x=>x.id===v.cur.clientId).name:"")} onResume={d=>{setCur(d.value.cur);setLines(d.value.lines||[]);setModal("form")}} onDiscard={d=>clearDraft(d.key)}/>}
      <div className="card">
        <div style={{position:"relative",maxWidth:360,marginBottom:18}}>
          <span style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:"var(--txt3)"}}><IC n="search" s={15}/></span>
          <input style={{paddingLeft:36}} placeholder="Buscar presupuesto..." value={q} onChange={e=>setQ(e.target.value)}/>
        </div>
        {filt.length===0?<div className="empty"><div className="ico">📋</div><h3>Sin presupuestos</h3></div>:(
          <div className="tbl-wrap"><table>
            <thead><tr><th>Número</th><th>Cliente</th><th className="hide-mobile">Válido hasta</th><th>Estado</th><th style={{textAlign:"right"}}>Total</th><th>Acciones</th></tr></thead>
            <tbody>{filt.map(qt=>{
              const c=clients.find(x=>x.id===qt.clientId);
              const cal=calcDoc(qt,c?.hasIva!==false);
              return <tr key={qt.id}>
                <td style={{color:"var(--acc)",fontWeight:700,fontFamily:"monospace",fontSize:12}}>{qt.number}</td>
                <td><div style={{fontWeight:600}}>{c?.name||"—"}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c?.company}</div></td>
                <td className="hide-mobile" style={{color:"var(--txt2)",fontSize:12}}>{fdate(qt.dueDate)}</td>
                <td><span className={`bdg bdg-${qt.status}`}>{qt.status==="converted"?"Convertido":"Pendiente"}</span>{qt.convertedTo&&<div style={{fontSize:10,color:"var(--txt3)",marginTop:3}}>→ {qt.convertedTo}</div>}</td>
                <td style={{textAlign:"right",fontWeight:800,color:"var(--acc)"}}>{fmt(cal.total)}</td>
                <td><div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
                  <button className="ico-btn" onClick={()=>{setCur({...qt});setLines(qt.items.map(i=>({...i,id:i.id||uid()})));setModal("form")}}><IC n="edit" s={14}/></button>
                  <button className="ico-btn" onClick={()=>duplicate(qt)} title="Duplicar"><IC n="copy" s={14}/></button>
                  <button className="ico-btn" onClick={()=>{genPDF(qt,c,company,template,"quote");pushNotif&&pushNotif(`📄 Presupuesto ${qt.number} descargado`,"📄");}} title="Descargar PDF"><IC n="pdf" s={14}/></button>
                  <button className="share-btn" onClick={()=>setShareDoc({doc:qt,client:c})} title="Compartir">↑ Enviar</button>
                  {qt.status!=="converted"&&<button className="btn btn-ok btn-sm" onClick={()=>convert(qt)} title="Convertir en factura (mismo cliente y líneas)"><IC n="conv" s={13}/></button>}
                  <button className="ico-btn err" onClick={()=>setConf(qt.id)}><IC n="del" s={14}/></button>
                </div></td>
              </tr>;
            })}</tbody>
          </table></div>
        )}
      </div>
      {modal==="form"&&cur&&(
        <Modal title={<>{cur.id?`Editar ${cur.number}`:"Nuevo Presupuesto"}<DraftTag at={draftAt}/></>} onClose={()=>setModal(null)} onSave={save} wide>
          <div className="fgrid" style={{marginBottom:18}}>
            <div><label>Número</label><input value={cur.number} onChange={e=>setCur(p=>({...p,number:e.target.value}))}/></div>
            <div><label>Cliente *</label><select value={cur.clientId} onChange={e=>setCur(p=>({...p,clientId:e.target.value}))}><option value="">— Seleccionar —</option>{clients.map(c=><option key={c.id} value={c.id}>{c.name}{c.company?` (${c.company})`:""}</option>)}</select></div>
            <div><label>Fecha</label><input type="date" value={cur.date} onChange={e=>setCur(p=>({...p,date:e.target.value}))}/></div>
            <div><label>Válido hasta</label><input type="date" value={cur.dueDate} onChange={e=>setCur(p=>({...p,dueDate:e.target.value}))}/></div>
          </div>
          <div className="divider"/>
          <h3 style={{fontSize:13,marginBottom:12}}>Líneas del presupuesto</h3>
          <DocLines items={lines} setItems={setLines} products={products} hasIva={clientHasIva}/>
          <div className="divider"/>
          <div><label>Notas / Condiciones</label><textarea value={cur.notes} onChange={e=>setCur(p=>({...p,notes:e.target.value}))} rows={2} placeholder="Válido por 30 días. Precios sin gastos de envío."/></div>
        </Modal>
      )}
      {conf&&<Confirm msg="¿Eliminar este presupuesto?" onOk={()=>{setQuotes(p=>p.filter(x=>x.id!==conf));setConf(null)}} onCancel={()=>setConf(null)}/>}
      {shareDoc&&<ShareModal doc={shareDoc.doc} client={shareDoc.client} company={company} template={template} type="quote" onClose={()=>setShareDoc(null)} pushNotif={pushNotif}/>}
    </div>
  );
};

