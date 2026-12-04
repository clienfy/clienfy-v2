import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc, todayISO } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast, DraftBanner, DraftTag } from "../components/ui";
import { useDraft, useDrafts, clearDraft } from "../lib/drafts";
import { downloadCSV } from "../lib/csv";
import { ShareModal } from "../components/ShareModal";
import { QuoteAssistant } from "../components/QuoteAssistant";

// ─── QUOTES ───────────────────────────────────────────────────────────────────
export const Quotes = ({qtemplates=[],setQtemplates,setClients,onNav,quotes,setQuotes,invoices,setInvoices,clients,products,company,template,pushNotif}) => {
  const [modal,setModal]=useState(null);
  const [cur,setCur]=useState(null);
  const [lines,setLines]=useState([]);
  const [conf,setConf]=useState(null);
  const [q,setQ]=useState("");
  const [tplList,setTplList]=useState(false);
  const [assist,setAssist]=useState(false);
  const [tplName,setTplName]=useState(null);
  const editing=modal==="form"&&!!cur;
  const dKey=editing?`quote:${cur.id||"new"}`:null;
  const draftAt=useDraft(dKey,{cur,lines},!!(cur&&(cur.clientId||lines.length||cur.notes)));
  const drafts=useDrafts("quote");
  const duplicate=(d)=>{
    const {id:_i,createdAt:_c,...rest}=d;
    setQuotes(p=>[...p,{...rest,id:uid(),number:nextNum(quotes,pfx),status:"pending",date:todayISO(),dueDate:todayISO(30),items:d.items.map(i=>({...i,id:uid()})),createdAt:new Date().toISOString()}]);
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
    const today=todayISO();
    const due=todayISO(30);
    const ni={...quote,id:uid(),number:nextNum(invoices,invPfx),type:"invoice",status:"pending",date:today,dueDate:due,fromQuote:quote.number,items:(quote.items||[]).map(i=>({...i,id:uid()})),createdAt:new Date().toISOString()};
    delete ni.convertedTo;
    setInvoices(p=>[...p,ni]);
    setQuotes(p=>p.map(x=>x.id===quote.id?{...x,status:"converted",convertedTo:ni.number}:x));
    toast(`✅ Factura ${ni.number} creada con los datos del presupuesto`,"ok");
    onNav&&onNav("invoices");
  };
  const newQuote=(items=[])=>{
    const today=todayISO();
    setCur({id:"",number:nextNum(quotes,pfx),type:"quote",clientId:"",date:today,dueDate:todayISO(30),status:"pending",items:[],notes:""});
    setLines(items.map(i=>({...i,id:uid()})));setModal("form");
  };
  const tplTotal=(t)=>t.items.reduce((s,i)=>s+(Number(i.qty)||0)*(Number(i.price)||0)*(1-(Number(i.discount)||0)/100),0);
  const saveTpl=()=>{
    const name=(tplName||"").trim();
    const clean=lines.filter(l=>(l.name||"").trim()||l.price);
    if(!name)return toast("Ponle un nombre a la plantilla.");
    if(!clean.length)return toast("Añade alguna línea antes de guardar la plantilla.");
    setQtemplates(p=>[...p,{id:uid(),name,items:clean.map(({id:_i,...r})=>r),notes:cur?.notes||""}]);
    setTplName(null);toast("Plantilla guardada ✔","ok");
  };
  const addTpl=(id)=>{
    const t=qtemplates.find(x=>x.id===id);if(!t)return;
    setLines(p=>[...p,...t.items.map(i=>({...i,id:uid()}))]);
    if(t.notes&&!cur.notes)setCur(p=>({...p,notes:t.notes}));
  };
  return (
    <div className="page-in">
      <PageHdr title="Presupuestos" sub={`${quotes.length} presupuestos`} icon="qt"
        actions={<><button className="btn btn-sec" onClick={()=>setAssist(true)} title="Pega el mensaje del cliente y se prepara el presupuesto">✨ Asistente</button><button className="btn btn-sec" onClick={()=>setTplList(true)}>📑 Plantillas{qtemplates.length?` (${qtemplates.length})`:""}</button><button className="btn btn-sec" onClick={exportCSV} disabled={!quotes.length}><IC n="dl" s={15}/>Exportar CSV</button><button className="btn btn-pri" onClick={()=>{setCur({id:"",number:nextNum(quotes,pfx),type:"quote",clientId:"",date:todayISO(),dueDate:todayISO(30),status:"pending",items:[],notes:""});setLines([]);setModal("form")}}><IC n="plus" s={15}/>Nuevo</button></>}/>
      {!editing&&<DraftBanner drafts={drafts} label={v=>(v.cur?.number||"")+(v.cur?.clientId&&clients.find(x=>x.id===v.cur.clientId)?" · "+clients.find(x=>x.id===v.cur.clientId).name:"")} onResume={d=>{setCur(d.value.cur);setLines(d.value.lines||[]);setModal("form")}} onDiscard={d=>clearDraft(d.key)}/>}
      <div className="card">
        <div style={{position:"relative",maxWidth:360,marginBottom:18}}>
          <span style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:"var(--txt3)"}}><IC n="search" s={15}/></span>
          <input style={{paddingLeft:36}} placeholder="Buscar presupuesto..." value={q} onChange={e=>setQ(e.target.value)}/>
        </div>
        {filt.length===0?<div className="empty"><div className="ico">📋</div><h3>Sin presupuestos</h3></div>:(
          <div className="tbl-wrap"><table className="cardrows">
            <thead><tr><th>Número</th><th>Cliente</th><th className="hide-mobile">Válido hasta</th><th>Estado</th><th style={{textAlign:"right"}}>Total</th><th>Acciones</th></tr></thead>
            <tbody>{filt.map(qt=>{
              const c=clients.find(x=>x.id===qt.clientId);
              const cal=calcDoc(qt,c?.hasIva!==false);
              return <tr key={qt.id}>
                <td style={{color:"var(--acc)",fontWeight:700,fontFamily:"monospace",fontSize:12}}>{qt.number}</td>
                <td className="t-client"><div style={{fontWeight:600}}>{c?.name||"—"}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{c?.company}</div></td>
                <td className="hide-mobile" style={{color:"var(--txt2)",fontSize:12}}>{fdate(qt.dueDate)}</td>
                <td><span className={`bdg bdg-${qt.status}`}>{qt.status==="converted"?"Convertido":"Pendiente"}</span>{qt.convertedTo&&<div style={{fontSize:10,color:"var(--txt3)",marginTop:3}}>→ {qt.convertedTo}</div>}</td>
                <td className="t-total" style={{textAlign:"right",fontWeight:800,color:"var(--acc)"}}>{fmt(cal.total)}</td>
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
          <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:12}}>
            {qtemplates.length>0&&<select style={{maxWidth:260}} value="" onChange={e=>{addTpl(e.target.value);e.target.value=""}}><option value="">📑 Añadir líneas de una plantilla…</option>{qtemplates.map(t=><option key={t.id} value={t.id}>{t.name} ({t.items.length} líneas)</option>)}</select>}
            {tplName===null
              ?<button className="btn btn-sec btn-sm" onClick={()=>setTplName("")} disabled={!lines.length}>💾 Guardar estas líneas como plantilla</button>
              :<><input autoFocus style={{maxWidth:240}} placeholder="Nombre (p. ej. Puerta lacada)" value={tplName} onChange={e=>setTplName(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();saveTpl()}}}/><button className="btn btn-pri btn-sm" onClick={saveTpl}>Guardar</button><button className="btn btn-sec btn-sm" onClick={()=>setTplName(null)}>Cancelar</button></>}
          </div>
          <DocLines items={lines} setItems={setLines} products={products} hasIva={clientHasIva}/>
          <div className="divider"/>
          <div><label>Notas / Condiciones</label><textarea value={cur.notes} onChange={e=>setCur(p=>({...p,notes:e.target.value}))} rows={2} placeholder="Válido por 30 días. Precios sin gastos de envío."/></div>
        </Modal>
      )}
      {assist&&<QuoteAssistant clients={clients} products={products} quotes={quotes} invoices={invoices} company={company} nextNumber={nextNum(quotes,pfx)} onClose={()=>setAssist(false)}
        onCreate={({newClient,cur:c,lines:ls})=>{ if(newClient&&setClients)setClients(p=>[...p,newClient]); setCur(c); setLines(ls); setAssist(false); setModal("form"); toast("Presupuesto preparado: revísalo y guarda ✔","ok"); }}/>}
      {tplList&&(
        <Modal title="📑 Plantillas de presupuesto" onClose={()=>setTplList(false)} onSave={()=>setTplList(false)} saveLabel="Cerrar">
          {qtemplates.length===0?<div className="empty"><div className="ico">📑</div><h3>Aún no tienes plantillas</h3><p style={{color:"var(--txt3)",fontSize:13,marginTop:6}}>Crea un presupuesto, añade las líneas de un trabajo que repites y pulsa «Guardar estas líneas como plantilla».</p></div>
          :qtemplates.map(t=>(
            <div key={t.id} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 0",borderBottom:"1px solid var(--bdr)",flexWrap:"wrap"}}>
              <div style={{flex:1,minWidth:160}}><div style={{fontWeight:700,fontSize:14}}>{t.name}</div><div style={{fontSize:12,color:"var(--txt3)"}}>{t.items.length} líneas · {fmt(tplTotal(t))} sin IVA</div></div>
              <button className="btn btn-pri btn-sm" onClick={()=>{setTplList(false);newQuote(t.items)}}>Crear presupuesto</button>
              <button className="ico-btn err" title="Eliminar plantilla" onClick={()=>setQtemplates(p=>p.filter(x=>x.id!==t.id))}><IC n="del" s={14}/></button>
            </div>
          ))}
        </Modal>
      )}
      {conf&&<Confirm msg="¿Eliminar este presupuesto?" onOk={()=>{setQuotes(p=>p.filter(x=>x.id!==conf));setConf(null)}} onCancel={()=>setConf(null)}/>}
      {shareDoc&&<ShareModal doc={shareDoc.doc} client={shareDoc.client} company={company} template={template} type="quote" onClose={()=>setShareDoc(null)} pushNotif={pushNotif}/>}
    </div>
  );
};

