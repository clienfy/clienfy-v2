import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { waLink, mailtoLink } from "../lib/share";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast, DraftBanner, DraftTag } from "../components/ui";
import { useDraft, useDrafts, clearDraft } from "../lib/drafts";
import { downloadCSV } from "../lib/csv";
import { ShareModal } from "../components/ShareModal";

// ─── CLIENTS ──────────────────────────────────────────────────────────────────
const emptyC = ()=>({id:"",name:"",company:"",email:"",phone:"",address:"",provincia:"",poblacion:"",cp:"",nif:"",hasIva:true});
export const Clients = ({clients,setClients,invoices,quotes}) => {
  const [modal,setModal]=useState(null);
  const [cur,setCur]=useState(emptyC());
  const [conf,setConf]=useState(null);
  const [q,setQ]=useState("");
  const editing=modal==="new"||modal==="edit";
  const dKey=editing?`client:${cur.id||"new"}`:null;
  const draftAt=useDraft(dKey,cur,!!(cur.name||cur.company||cur.email||cur.phone||cur.nif||cur.address));
  const drafts=useDrafts("client");
  const exportCSV=()=>downloadCSV("clientes.csv",["Nombre","Empresa","Email","Teléfono","NIF/CIF","Dirección","Población","Provincia","CP","IVA"],clients.map(x=>[x.name,x.company,x.email,x.phone,x.nif,x.address,x.poblacion,x.provincia,x.cp,x.hasIva?"Sí":"No"]));
  const filt=clients.filter(c=>[c.name,c.company,c.email,c.nif].some(f=>f?.toLowerCase().includes(q.toLowerCase())));
  const save=()=>{
    if(!cur.name.trim())return toast("El nombre es obligatorio.");
    clearDraft(dKey);
    if(modal==="new") setClients(p=>[...p,{...cur,id:uid(),createdAt:new Date().toISOString()}]);
    else setClients(p=>p.map(c=>c.id===cur.id?cur:c));
    setModal(null);
  };
  return (
    <div className="page-in">
      <PageHdr title="Clientes" sub={`${clients.length} clientes`} icon="clients"
        actions={<><button className="btn btn-sec" onClick={exportCSV} disabled={!clients.length}><IC n="dl" s={15}/>Exportar CSV</button><button className="btn btn-pri" onClick={()=>{setCur(emptyC());setModal("new")}}><IC n="plus" s={15}/>Nuevo Cliente</button></>}/>
      {!editing&&<DraftBanner drafts={drafts} label={v=>v.name||v.company||"Cliente sin nombre"} onResume={d=>{setCur(d.value);setModal(d.key.endsWith(":new")?"new":"edit")}} onDiscard={d=>clearDraft(d.key)}/>}
      <div className="card">
        <div style={{position:"relative",maxWidth:360,marginBottom:18}}>
          <span style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:"var(--txt3)"}}><IC n="search" s={15}/></span>
          <input style={{paddingLeft:36}} placeholder="Buscar cliente..." value={q} onChange={e=>setQ(e.target.value)}/>
        </div>
        {filt.length===0?<div className="empty"><div className="ico">👤</div><h3>Sin clientes</h3></div>:(
          <div className="tbl-wrap"><table className="cardrows">
            <thead><tr><th>Cliente</th><th className="hide-mobile">Empresa</th><th className="hide-mobile">Email</th><th>IVA</th><th>Acciones</th></tr></thead>
            <tbody>{filt.map(c=>(
              <tr key={c.id}>
                <td><button onClick={()=>{setCur(c);setModal("view")}} style={{all:"unset",cursor:"pointer",fontWeight:600,color:"var(--pri)",fontSize:13}}>{c.name}</button>
                  <div style={{fontSize:11,color:"var(--txt3)"}} className="hide-mobile">{c.nif}</div>
                </td>
                <td className="hide-mobile" style={{color:"var(--txt2)"}}>{c.company||"—"}</td>
                <td className="hide-mobile" style={{color:"var(--txt2)",fontSize:12}}>{c.email}</td>
                <td><span className={`bdg bdg-${c.hasIva?"active":"inactive"}`}>{c.hasIva?"Con IVA":"Sin IVA"}</span></td>
                <td><div style={{display:"flex",gap:5}}>
                  {c.phone&&<button className="ico-btn" title="WhatsApp" onClick={()=>window.open(waLink(c.phone,""),"_blank")}>💬</button>}
                  {c.email&&<button className="ico-btn" title="Enviar email" onClick={()=>{window.location.href=mailtoLink(c.email,"","")}}>✉️</button>}
                  <button className="ico-btn" onClick={()=>{setCur({...c});setModal("edit")}}><IC n="edit" s={14}/></button>
                  <button className="ico-btn err" onClick={()=>setConf(c.id)}><IC n="del" s={14}/></button>
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {(modal==="new"||modal==="edit")&&(
        <Modal title={<>{modal==="new"?"Nuevo Cliente":"Editar Cliente"}<DraftTag at={draftAt}/></>} onClose={()=>setModal(null)} onSave={save}>
          <div className="fgrid">
            <div><label>Nombre *</label><input value={cur.name} onChange={e=>setCur(p=>({...p,name:e.target.value}))} placeholder="Juan García"/></div>
            <div><label>Empresa</label><input value={cur.company} onChange={e=>setCur(p=>({...p,company:e.target.value}))} placeholder="Empresa S.L."/></div>
            <div><label>Email</label><input type="email" value={cur.email} onChange={e=>setCur(p=>({...p,email:e.target.value}))} placeholder="email@empresa.com"/></div>
            <div><label>Teléfono</label><input value={cur.phone} onChange={e=>setCur(p=>({...p,phone:e.target.value}))} placeholder="666 000 000"/></div>
            <div className="ffull"><label>Dirección</label><input value={cur.address} onChange={e=>setCur(p=>({...p,address:e.target.value}))} placeholder="Calle Principal 1"/></div>
            <div><label>Población</label><input value={cur.poblacion||""} onChange={e=>setCur(p=>({...p,poblacion:e.target.value}))} placeholder="Madrid"/></div>
            <div><label>Provincia</label><input value={cur.provincia||""} onChange={e=>setCur(p=>({...p,provincia:e.target.value}))} placeholder="Madrid"/></div>
            <div><label>Código Postal</label><input value={cur.cp||""} onChange={e=>setCur(p=>({...p,cp:e.target.value}))} placeholder="28001"/></div>
            <div><label>NIF / CIF</label><input value={cur.nif} onChange={e=>setCur(p=>({...p,nif:e.target.value}))} placeholder="B12345678"/></div>
            <div>
              <label>Aplica IVA en facturas</label>
              <Toggle on={cur.hasIva} onToggle={()=>setCur(p=>({...p,hasIva:!p.hasIva}))} labelOn="Con IVA" labelOff="Sin IVA"/>
            </div>
          </div>
        </Modal>
      )}
      {modal==="view"&&(
        <Modal title="Detalle del Cliente" onClose={()=>setModal(null)}>
          <div className="fgrid" style={{marginBottom:20}}>
            {[["Nombre",cur.name],["Empresa",cur.company||"—"],["Email",cur.email||"—"],["Teléfono",cur.phone||"—"],["Dirección",cur.address||"—"],["Población",cur.poblacion||"—"],["Provincia",cur.provincia||"—"],["Código Postal",cur.cp||"—"],["NIF/CIF",cur.nif||"—"]].map(([k,v])=>(
              <div key={k}><div style={{fontSize:11,color:"var(--txt3)",textTransform:"uppercase",letterSpacing:"1px",fontWeight:600,marginBottom:3}}>{k}</div><div style={{fontWeight:500}}>{v}</div></div>
            ))}
            <div><div style={{fontSize:11,color:"var(--txt3)",textTransform:"uppercase",letterSpacing:"1px",fontWeight:600,marginBottom:6}}>IVA</div><span className={`bdg bdg-${cur.hasIva?"active":"inactive"}`}>{cur.hasIva?"Con IVA":"Sin IVA"}</span></div>
          </div>
          <div className="divider"/>
          <h3 style={{fontSize:13,marginBottom:12}}>Historial</h3>
          {[...invoices.filter(i=>i.clientId===cur.id),...quotes.filter(q=>q.clientId===cur.id)].length===0
            ?<p style={{color:"var(--txt3)",fontSize:13}}>Sin documentos.</p>
            :<div style={{display:"flex",flexDirection:"column",gap:7}}>
              {[...invoices.filter(i=>i.clientId===cur.id),...quotes.filter(q=>q.clientId===cur.id)].map(d=>(
                <div key={d.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"9px 13px",background:"var(--sur2)",borderRadius:7,flexWrap:"wrap",gap:8}}>
                  <span style={{fontWeight:600,color:"var(--pri)",fontSize:12}}>{d.number}</span>
                  <span style={{color:"var(--txt2)",fontSize:11}}>{fdate(d.date)}</span>
                  <span className={`bdg bdg-${d.status}`}>{d.status==="paid"?"Pagada":"Pendiente"}</span>
                </div>
              ))}
            </div>}
        </Modal>
      )}
      {conf&&<Confirm msg="¿Eliminar este cliente?" onOk={()=>{setClients(p=>p.filter(c=>c.id!==conf));setConf(null)}} onCancel={()=>setConf(null)}/>}
    </div>
  );
};

