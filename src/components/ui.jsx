import { useState, useEffect } from "react";
import { uid, fmt, calcDoc } from "../lib/utils";

// ─── ICONOS ───────────────────────────────────────────────────────────────────
export const IC = ({n,s=18,c="currentColor"}) => {
  const m = {
    copy:<><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></>,
    dl:<><path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M4 20h16"/></>,
    dash:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    clients:<><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></>,
    prods:<><rect x="2" y="7" width="20" height="15" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/><line x1="12" y1="12" x2="12" y2="17"/><line x1="9.5" y1="14.5" x2="14.5" y2="14.5"/></>,
    inv:<><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></>,
    qt:<><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></>,
    set:<><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></>,
    plus:<><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>,
    edit:<><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></>,
    del:<><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/></>,
    pdf:<><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6m-6 4h4"/></>,
    conv:<><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></>,
    euro:<><path d="M4 10h12M4 14h12M19.5 9.5a7.5 7.5 0 110 5"/></>,
    chart:<><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></>,
    ok:<><polyline points="20 6 9 17 4 12"/></>,
    x:<><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>,
    menu:<><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></>,
    search:<><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></>,
    warn:<><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>,
    cat:<><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></>,
    img:<><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></>,
  };
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{m[n]}</svg>;
};


// ─── UI HELPERS ───────────────────────────────────────────────────────────────
export const Toggle = ({on, onToggle, labelOn="Sí", labelOff="No"}) => (
  <div className="toggle-wrap">
    <button className={`toggle ${on?"on":"off"}`} onClick={onToggle} type="button">
      <div className="knob"/>
    </button>
    <span className="tog-val" style={{color:on?"var(--ok)":"var(--txt3)"}}>{on?labelOn:labelOff}</span>
  </div>
);

export const Modal = ({title, onClose, onSave, saveLabel="Guardar", children, wide=false}) => (
  <div className="overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
    <div className="modal" style={{maxWidth:wide?"100%":"760px",height:wide?"calc(100vh - 32px)":undefined,maxHeight:wide?"none":undefined}}>
      <div className="mhdr">
        <h2 style={{fontSize:17}}>{title}</h2>
        <button className="ico-btn" onClick={onClose}><IC n="x" s={17}/></button>
      </div>
      <div className="mbdy">{children}</div>
      <div className="mftr">
        <button className="btn btn-sec" onClick={onClose}>Cancelar</button>
        {onSave && <button className="btn btn-pri" onClick={onSave}><IC n="ok" s={15}/>{saveLabel}</button>}
      </div>
    </div>
  </div>
);

export const Confirm = ({msg, onOk, onCancel}) => (
  <div className="overlay" onClick={e=>e.target===e.currentTarget&&onCancel()}>
    <div className="modal" style={{maxWidth:400}}>
      <div className="mbdy" style={{textAlign:"center",padding:"36px 24px"}}>
        <div style={{width:52,height:52,borderRadius:"50%",background:"var(--err-bg)",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}><IC n="warn" s={26} c="var(--err)"/></div>
        <h3 style={{fontSize:17,marginBottom:8}}>¿Estás seguro?</h3>
        <p style={{color:"var(--txt2)",marginBottom:24,fontSize:13}}>{msg}</p>
        <div style={{display:"flex",gap:10,justifyContent:"center"}}>
          <button className="btn btn-sec" onClick={onCancel}>Cancelar</button>
          <button className="btn btn-err" onClick={onOk}><IC n="del" s={14}/>Eliminar</button>
        </div>
      </div>
    </div>
  </div>
);

export const PageHdr = ({title, sub, icon, actions}) => (
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24,flexWrap:"wrap",gap:12}} className="ph-actions">
    <div style={{display:"flex",alignItems:"center",gap:12}}>
      <div style={{width:44,height:44,borderRadius:12,background:"var(--pri-bg)",border:"1px solid rgba(79,110,247,.3)",display:"flex",alignItems:"center",justifyContent:"center",color:"var(--pri)",flexShrink:0}}><IC n={icon} s={21}/></div>
      <div><h1 style={{fontSize:21}}>{title}</h1>{sub&&<p style={{color:"var(--txt2)",fontSize:12,marginTop:2}}>{sub}</p>}</div>
    </div>
    {actions&&<div className="ph-actbox" style={{display:"flex",gap:8,flexWrap:"wrap"}}>{actions}</div>}
  </div>
);

export const StatCard = ({label, value, icon, color="--pri", sub}) => (
  <div className="card statcard" style={{position:"relative",overflow:"hidden"}}>
    <div style={{position:"absolute",top:0,right:0,width:70,height:70,background:`var(${color}-bg)`,borderRadius:"0 0 0 70px",display:"flex",alignItems:"flex-start",justifyContent:"flex-end",padding:"12px 12px 0 0"}}>
      <IC n={icon} s={20} c={`var(${color})`}/>
    </div>
    <div style={{fontSize:11,color:"var(--txt3)",textTransform:"uppercase",letterSpacing:"1px",fontWeight:600,marginBottom:6}}>{label}</div>
    <div className="sv" style={{fontSize:26,fontWeight:800,fontFamily:"var(--font-h)",lineHeight:1}}>{value}</div>
    {sub&&<div style={{fontSize:11,color:"var(--txt2)",marginTop:5}}>{sub}</div>}
  </div>
);

// ─── DOCUMENT LINES ──────────────────────────────────────────────────────────
// Campo numérico sin flechas: vacío cuando vale 0, acepta coma o punto
const parseNum = (t) => { const n = parseFloat(String(t).replace(",", ".")); return Number.isFinite(n) ? n : 0; };
export const NumInput = ({ value, onChange, onBlur, onKeyDown, placeholder = "", style, max, ...rest }) => {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => { if (parseNum(text) !== (Number(value) || 0)) setText(value ? String(value) : ""); }, [value]); // eslint-disable-line
  return <input {...rest} type="text" inputMode="decimal" autoComplete="off" value={text} placeholder={placeholder} style={style}
    onFocus={(e) => e.target.select()}
    onKeyDown={onKeyDown}
    onBlur={onBlur}
    onChange={(e) => {
      const t = e.target.value;
      if (!/^\d*[.,]?\d*$/.test(t)) return;
      let n = parseNum(t);
      if (max != null && n > max) n = max;
      setText(max != null && n === max && parseNum(t) > max ? String(max) : t);
      onChange(n);
    }} />;
};

// ─── DOCUMENT LINES ──────────────────────────────────────────────────────────
export const DocLines = ({items, setItems, products, hasIva}) => {
  const add = () => setItems(p=>[...p,{id:uid(),productId:"",name:"",qty:1,price:0,iva:21,discount:0}]);
  const upd = (id,k,v) => setItems(p=>p.map(l=>l.id===id?{...l,[k]:v}:l));
  const rm = (id) => setItems(p=>p.filter(l=>l.id!==id));
  const dup = (id) => setItems(p=>{ const i=p.findIndex(l=>l.id===id); if(i<0) return p; const c=[...p]; c.splice(i+1,0,{...p[i],id:uid()}); return c; });
  const move = (id,d) => setItems(p=>{ const i=p.findIndex(l=>l.id===id), j=i+d; if(i<0||j<0||j>=p.length) return p; const c=[...p]; [c[i],c[j]]=[c[j],c[i]]; return c; });
  const selProd = (lid, pid) => {
    const pr = products.find(p=>p.id===pid);
    if(pr) setItems(p=>p.map(l=>l.id===lid?{...l,productId:pid,name:pr.name,price:pr.price,iva:pr.iva}:l));
    else upd(lid,"productId","");
  };
  const enterAdd = (isLast) => (e) => { if(e.key==="Enter" && isLast){ e.preventDefault(); add(); } };
  const calc = calcDoc({items},hasIva);
  return (
    <div>
      <div className="tbl-wrap">
        <table className="lines-table" style={{minWidth:600}}>
          <thead><tr>
            <th>Producto / Descripción</th>
            <th style={{width:110,textAlign:"center"}}>Cant.</th>
            <th style={{width:130,textAlign:"right"}}>Precio</th>
            <th style={{width:110,textAlign:"right"}}>Dto %</th>
            {hasIva&&<th style={{width:120,textAlign:"right"}}>IVA %</th>}
            <th style={{width:130,textAlign:"right"}}>Total</th>
            <th style={{width:112}}/>
          </tr></thead>
          <tbody>
            {items.map((line,i)=>{
              const cl = calc.items[i]||{};
              const last = i===items.length-1;
              return <tr key={line.id}>
                <td className="l-desc">
                  <div style={{display:"flex",flexDirection:"column",gap:5}}>
                    <select value={line.productId} onChange={e=>selProd(line.id,e.target.value)} style={{fontSize:12}}>
                      <option value="">— Seleccionar —</option>
                      {products.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <input value={line.name} onChange={e=>upd(line.id,"name",e.target.value)} placeholder="Descripción libre..." style={{fontSize:12}}/>
                  </div>
                </td>
                <td data-label="Cantidad"><NumInput value={line.qty} onChange={v=>upd(line.id,"qty",v)} onBlur={()=>{ if(!line.qty) upd(line.id,"qty",1); }} style={{textAlign:"center",fontSize:15,padding:"10px 8px",fontWeight:600}}/></td>
                <td data-label="Precio €"><NumInput value={line.price} placeholder="0,00" onChange={v=>upd(line.id,"price",v)} onKeyDown={enterAdd(last&&!hasIva)} style={{textAlign:"right",fontSize:15,padding:"10px 8px"}}/></td>
                <td data-label="Dto. %"><NumInput value={line.discount} max={100} placeholder="0" onChange={v=>upd(line.id,"discount",v)} onKeyDown={enterAdd(last&&!hasIva)} style={{textAlign:"right",fontSize:15,padding:"10px 8px"}}/></td>
                {hasIva&&<td data-label="IVA"><select value={line.iva} onChange={e=>upd(line.id,"iva",parseFloat(e.target.value))} style={{textAlign:"right",fontSize:15,padding:"10px 8px",fontWeight:600}}>{[0,4,10,21].map(v=><option key={v} value={v}>{v}%</option>)}</select></td>}
                <td className="l-tot" data-label="Total" style={{textAlign:"right",fontWeight:700}}>{fmt(cl.total||0)}</td>
                <td className="l-act"><div style={{display:"flex",gap:2}}>
                  <button className="ico-btn" title="Subir" disabled={i===0} onClick={()=>move(line.id,-1)}>↑</button>
                  <button className="ico-btn" title="Bajar" disabled={last} onClick={()=>move(line.id,1)}>↓</button>
                  <button className="ico-btn" title="Duplicar línea" onClick={()=>dup(line.id)}><IC n="copy" s={13}/></button>
                  <button className="ico-btn err" title="Quitar línea" onClick={()=>rm(line.id)}><IC n="x" s={13}/></button>
                </div></td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <button className="btn btn-sec btn-sm" style={{marginTop:10}} onClick={add}><IC n="plus" s={13}/>Añadir línea</button>
      <div className="totwrap" style={{marginTop:18,display:"flex",justifyContent:"flex-end"}}>
        <div style={{background:"var(--sur2)",borderRadius:10,padding:"14px 18px",minWidth:270}}>
          <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",fontSize:13,color:"var(--txt2)"}}>
            <span>Base imponible</span><span>{fmt(calc.subtotal)}</span>
          </div>
          {hasIva&&<div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",fontSize:13,color:"var(--txt2)"}}>
            <span>IVA total</span><span>{fmt(calc.totalIva)}</span>
          </div>}
          <div className="divider" style={{margin:"8px 0"}}/>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:17,fontWeight:800,fontFamily:"Syne"}}>
            <span>TOTAL</span><span style={{color:"var(--pri)"}}>{fmt(calc.total)}</span>
          </div>
          <div style={{fontSize:11,color:"var(--txt3)",marginTop:6,textAlign:"right"}}>{items.length} {items.length===1?"línea":"líneas"} · Enter en el precio añade otra</div>
        </div>
      </div>
    </div>
  );
};



// ─── TOASTS ──────────────────────────────────────────────────────────────────
export const toast = (msg, type = "") => window.dispatchEvent(new CustomEvent("clienfy-toast", { detail: { msg, type } }));
export const ToastHost = () => {
  const [list, setList] = useState([]);
  useEffect(() => {
    const on = (e) => {
      const id = uid();
      setList((p) => [...p.slice(-3), { id, ...e.detail }]);
      setTimeout(() => setList((p) => p.filter((t) => t.id !== id)), 4200);
    };
    window.addEventListener("clienfy-toast", on);
    return () => window.removeEventListener("clienfy-toast", on);
  }, []);
  return <div className="toasts" role="status" aria-live="polite">{list.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.msg}</div>)}</div>;
};

// ─── BORRADORES ──────────────────────────────────────────────────────────────
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "hace un momento";
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
};
export const DraftTag = ({ at }) => at ? <span className="draft-tag">✓ Borrador autoguardado</span> : null;
export const DraftBanner = ({ drafts, label, onResume, onDiscard }) => !drafts.length ? null : (
  <div className="draft-banners">
    {drafts.map((d) => (
      <div key={d.key} className="draft-banner">
        <span style={{ fontSize: 18 }}>📝</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <b>Tienes un borrador sin guardar</b>
          <div className="draft-sub">{label(d.value)} · {ago(d.savedAt)}</div>
        </div>
        <button className="btn btn-pri btn-sm" onClick={() => onResume(d)}>Continuar</button>
        <button className="btn btn-sec btn-sm" onClick={() => onDiscard(d)}>Descartar</button>
      </div>
    ))}
  </div>
);
