import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast, DraftBanner, DraftTag } from "../components/ui";
import { useDraft, useDrafts, clearDraft } from "../lib/drafts";
import { downloadCSV } from "../lib/csv";
import { ShareModal } from "../components/ShareModal";

// ─── PRODUCTS ─────────────────────────────────────────────────────────────────
const emptyP=()=>({id:"",name:"",description:"",price:"",iva:21,active:true,category:""});
export const Products = ({products,setProducts,categories,setCategories,company,template}) => {
  const [modal,setModal]=useState(null);
  const [cur,setCur]=useState(emptyP());
  const [conf,setConf]=useState(null);
  const [q,setQ]=useState("");
  const editing=modal==="new"||modal==="edit";
  const dKey=editing?`product:${cur.id||"new"}`:null;
  const draftAt=useDraft(dKey,cur,!!(cur.name||cur.description||cur.price));
  const drafts=useDrafts("product");
  const [fa,setFa]=useState("all");
  const [catModal,setCatModal]=useState(false);
  const [catOpts,setCatOpts]=useState({showIvaLabel:true,showIvaPrice:true});
  const [newCatInput,setNewCatInput]=useState("");
  const [showNewCat,setShowNewCat]=useState(false);
  const allCats=useMemo(()=>[...new Set([...categories,...products.map(p=>p.category)].filter(Boolean))].sort(),[categories,products]);
  const firstCat=allCats[0]||"";
  const filt=products.filter(p=>{
    const ms=[p.name,p.description,p.category].some(f=>f?.toLowerCase().includes(q.toLowerCase()));
    const ma=fa==="all"||(fa==="active"?p.active:!p.active);
    return ms&&ma;
  });
  const save=()=>{
    if(!cur.name.trim()||!cur.price)return toast("Nombre y precio obligatorios.");
    clearDraft(dKey);
    const d={...cur,price:parseFloat(String(cur.price).replace(",","."))};
    if(modal==="new") setProducts(p=>[...p,{...d,id:uid()}]);
    else setProducts(p=>p.map(x=>x.id===d.id?d:x));
    setModal(null);setShowNewCat(false);setNewCatInput("");
  };
  return (
    <div className="page-in">
      <PageHdr title="Productos & Servicios" sub={`${products.filter(p=>p.active).length} activos`} icon="prods"
        actions={<>
          <button className="btn btn-sec btn-sm" onClick={()=>setCatModal(true)}><IC n="cat" s={14}/>Catálogo PDF</button>
          <button className="btn btn-pri" onClick={()=>{setCur({...emptyP(),category:firstCat});setShowNewCat(false);setNewCatInput("");setModal("new")}}><IC n="plus" s={15}/>Nuevo</button>
        </>}/>
      {!editing&&<DraftBanner drafts={drafts} label={v=>v.name||"Producto sin nombre"} onResume={d=>{setCur(d.value);setShowNewCat(false);setModal(d.key.endsWith(":new")?"new":"edit")}} onDiscard={d=>clearDraft(d.key)}/>}
      <div className="card">
        <div style={{display:"flex",gap:10,marginBottom:18,flexWrap:"wrap"}}>
          <div style={{position:"relative",flex:1,minWidth:180}}>
            <span style={{position:"absolute",left:11,top:"50%",transform:"translateY(-50%)",color:"var(--txt3)"}}><IC n="search" s={15}/></span>
            <input style={{paddingLeft:36}} placeholder="Buscar..." value={q} onChange={e=>setQ(e.target.value)}/>
          </div>
          <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
            {[["all","Todos"],["active","Activos"],["inactive","Inactivos"]].map(([v,l])=>(
              <button key={v} className={`btn btn-sm ${fa===v?"btn-pri":"btn-sec"}`} onClick={()=>setFa(v)}>{l}</button>
            ))}
          </div>
        </div>
        {filt.length===0?<div className="empty"><div className="ico">📦</div><h3>Sin productos</h3></div>:(
          <div className="tbl-wrap"><table>
            <thead><tr><th>Nombre</th><th className="hide-mobile">Categoría</th><th style={{textAlign:"right"}}>Precio</th><th style={{textAlign:"right"}} className="hide-mobile">Con IVA</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{filt.map(p=>(
              <tr key={p.id}>
                <td><div style={{fontWeight:600}}>{p.name}</div><div style={{fontSize:11,color:"var(--txt3)"}}>{p.description}</div></td>
                <td className="hide-mobile"><span style={{fontSize:11,background:"var(--sur2)",padding:"3px 9px",borderRadius:20,color:"var(--txt2)"}}>{p.category}</span></td>
                <td style={{textAlign:"right",fontWeight:700}}>{fmt(p.price)}</td>
                <td style={{textAlign:"right",color:"var(--acc)",fontWeight:600}} className="hide-mobile">{fmt(p.price*(1+p.iva/100))}</td>
                <td><button onClick={()=>setProducts(pr=>pr.map(x=>x.id===p.id?{...x,active:!x.active}:x))}><span className={`bdg bdg-${p.active?"active":"inactive"}`}>{p.active?"Activo":"Inactivo"}</span></button></td>
                <td><div style={{display:"flex",gap:5}}>
                  <button className="ico-btn" onClick={()=>{setCur({...p});setModal("edit")}}><IC n="edit" s={14}/></button>
                  <button className="ico-btn err" onClick={()=>setConf(p.id)}><IC n="del" s={14}/></button>
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
      {/* Modal catálogo con opciones IVA */}
      {catModal&&(
        <Modal title="Generar Catálogo PDF" onClose={()=>setCatModal(false)}
          onSave={()=>{dlHTML(buildCatalogHTML(products,company,catOpts.showIvaLabel,catOpts.showIvaPrice),`catalogo-${company.name.replace(/\s/g,"-")}.html`);setCatModal(false);}}
          saveLabel="Descargar Catálogo">
          <p style={{color:"var(--txt2)",fontSize:13,marginBottom:20}}>Configura cómo se mostrarán los precios en el catálogo.</p>
          <div style={{display:"flex",flexDirection:"column",gap:16}}>
            <div style={{padding:"16px 18px",background:"var(--sur2)",borderRadius:10}}>
              <label style={{marginBottom:8}}>Precio mostrado</label>
              <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                <button className={`btn btn-sm ${catOpts.showIvaPrice?"btn-pri":"btn-sec"}`} onClick={()=>setCatOpts(p=>({...p,showIvaPrice:true}))}>Con IVA incluido</button>
                <button className={`btn btn-sm ${!catOpts.showIvaPrice?"btn-pri":"btn-sec"}`} onClick={()=>setCatOpts(p=>({...p,showIvaPrice:false}))}>Sin IVA</button>
              </div>
            </div>
            <div style={{padding:"16px 18px",background:"var(--sur2)",borderRadius:10}}>
              <label style={{marginBottom:8}}>Texto indicativo de IVA bajo el precio</label>
              <Toggle on={catOpts.showIvaLabel} onToggle={()=>setCatOpts(p=>({...p,showIvaLabel:!p.showIvaLabel}))} labelOn="Mostrar etiqueta" labelOff="Sin etiqueta"/>
              <p style={{fontSize:11,color:"var(--txt3)",marginTop:6}}>
                {catOpts.showIvaLabel ? (catOpts.showIvaPrice?"Aparecerá «IVA incl.» bajo cada precio":"Aparecerá «Sin IVA» bajo cada precio") : "No aparecerá ningún texto de IVA"}
              </p>
            </div>
          </div>
          <div style={{marginTop:20,padding:"14px 18px",background:"var(--pri-bg)",borderRadius:8,border:"1px solid var(--pri-bdr)",fontSize:12,color:"var(--txt2)"}}>
            Vista previa: precio de «{products[0]?.name||"Producto"}» → <strong style={{color:"var(--txt)"}}>{fmt((catOpts.showIvaPrice?(products[0]?.price||0)*(1+(products[0]?.iva||21)/100):(products[0]?.price||0)))}</strong>{catOpts.showIvaLabel?" "+( catOpts.showIvaPrice?"(IVA incl.)":"(Sin IVA)"):""}
          </div>
        </Modal>
      )}
      {(modal==="new"||modal==="edit")&&(
        <Modal title={<>{modal==="new"?"Nuevo Producto":"Editar Producto"}<DraftTag at={draftAt}/></>} onClose={()=>setModal(null)} onSave={save}>
          <div className="fgrid">
            <div><label>Nombre *</label><input value={cur.name} onChange={e=>setCur(p=>({...p,name:e.target.value}))} placeholder="Consultoría Web"/></div>
            <div><label>Categoría</label>
              {showNewCat?(
                <div style={{display:"flex",gap:6}}>
                  <input
                    autoFocus
                    value={newCatInput}
                    onChange={e=>setNewCatInput(e.target.value)}
                    placeholder="Nombre de la categoría..."
                    onKeyDown={e=>{
                      if(e.key==="Enter"){
                        const v=newCatInput.trim();
                        if(v){
                          setCur(prev=>({...prev,category:v}));
                          if(!categories.includes(v)) setCategories(prev=>[...prev,v]);
                          setShowNewCat(false);
                          setNewCatInput("");
                        }
                      }
                      if(e.key==="Escape"){setShowNewCat(false);setNewCatInput("");}
                    }}
                  />
                  <button type="button" className="btn btn-pri btn-sm" style={{flexShrink:0}} onClick={()=>{
                    const v=newCatInput.trim();
                    if(v){
                      setCur(prev=>({...prev,category:v}));
                      if(!categories.includes(v)) setCategories(prev=>[...prev,v]);
                      setShowNewCat(false);
                      setNewCatInput("");
                    }
                  }}>OK</button>
                  <button type="button" className="btn btn-sec btn-sm" style={{flexShrink:0}} onClick={()=>{setShowNewCat(false);setNewCatInput("");}}>✕</button>
                </div>
              ):(
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  <div style={{display:"flex",gap:6,alignItems:"center"}}>
                    <select style={{flex:1}} value={cur.category} onChange={e=>{
                      if(e.target.value==="__new__"){setShowNewCat(true);}
                      else setCur(p=>({...p,category:e.target.value}));
                    }}>
                      {allCats.length===0&&<option value="">Sin categorías aún</option>}
                      {allCats.map(c=><option key={c} value={c}>{c}</option>)}
                      <option value="__new__">＋ Nueva categoría...</option>
                    </select>
                    {cur.category&&allCats.includes(cur.category)&&(
                      <button type="button" className="ico-btn err" title="Eliminar categoría" onClick={()=>{
                        if(!window.confirm(`¿Eliminar la categoría "${cur.category}"? Los productos que la usen quedarán sin categoría.`)) return;
                        setCategories(prev=>prev.filter(c=>c!==cur.category));
                        setProducts(prev=>prev.map(p=>p.category===cur.category?{...p,category:""}:p));
                        setCur(prev=>({...prev,category:allCats.filter(c=>c!==cur.category)[0]||""}));
                      }}><IC n="del" s={14}/></button>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="ffull"><label>Descripción</label><textarea value={cur.description} onChange={e=>setCur(p=>({...p,description:e.target.value}))} rows={2} placeholder="Descripción del producto..."/></div>
            <div><label>Precio base (sin IVA) *</label><input type="text" inputMode="decimal" autoComplete="off" value={cur.price} onChange={e=>{const t=e.target.value;if(/^\d*[.,]?\d*$/.test(t))setCur(p=>({...p,price:t}))}} onFocus={e=>e.target.select()} placeholder="0,00"/></div>
            <div><label>IVA aplicable</label><select value={cur.iva} onChange={e=>setCur(p=>({...p,iva:parseFloat(e.target.value)}))}>{[0,4,10,21].map(v=><option key={v} value={v}>{v}% {v===0?"— Exento":v===4?"— Superreducido":v===10?"— Reducido":"— General"}</option>)}</select></div>
            <div><label>Estado</label><Toggle on={cur.active} onToggle={()=>setCur(p=>({...p,active:!p.active}))} labelOn="Activo" labelOff="Inactivo"/></div>
          </div>
          {cur.price&&<div style={{marginTop:14,padding:"11px 14px",background:"var(--pri-bg)",borderRadius:7,fontSize:13,color:"var(--txt2)"}}>
            Precio con IVA ({cur.iva}%): <strong style={{color:"var(--txt)"}}>{fmt(parseFloat(String(cur.price||0).replace(",","."))*(1+(cur.iva||0)/100))}</strong>
          </div>}
        </Modal>
      )}
      {conf&&<Confirm msg="¿Eliminar este producto?" onOk={()=>{setProducts(p=>p.filter(x=>x.id!==conf));setConf(null)}} onCancel={()=>setConf(null)}/>}
    </div>
  );
};

