import { useState, useRef, useMemo, useEffect } from "react";
import { uid, fmt, fdate, nextNum, calcDoc } from "../lib/utils";
import { genPDF, dlHTML, buildInvoiceHTML, buildCatalogHTML } from "../lib/docs";
import { IC, Toggle, Modal, Confirm, PageHdr, StatCard, DocLines, toast } from "../components/ui";
import { ShareModal } from "../components/ShareModal";

// ─── SETTINGS ─────────────────────────────────────────────────────────────────
const FONTS=["Montserrat","Georgia","Trebuchet MS","Verdana","Arial","Courier New","Times New Roman"];
const LAYOUTS=[{k:"classic",l:"Clásico",d:"Cabecera con línea inferior"},{k:"modern",l:"Moderno",d:"Cabecera con fondo de color"},{k:"minimal",l:"Minimalista",d:"Solo línea fina"}];
const PALETTES=[{p:"#1d6ef5",a:"#11c48a",n:"Azul"},{p:"#1a1a2e",a:"#e94560",n:"Dark"},{p:"#065f46",a:"#10b981",n:"Verde"},{p:"#7c3aed",a:"#f59e0b",n:"Morado"},{p:"#1e293b",a:"#0ea5e9",n:"Slate"},{p:"#9f1239",a:"#fb7185",n:"Rojo"}];

export const Settings = ({company,setCompany,template,setTemplate,exportAll}) => {
  const [tab,setTab]=useState("empresa");
  const [form,setForm]=useState({...company});
  const [tpl,setTpl]=useState({...template});
  const [saved,setSaved]=useState(false);
  const [cropModal,setCropModal]=useState(false);
  const [rawImage,setRawImage]=useState(null);
  const logoRef=useRef();
  const cropCanvasRef=useRef();
  const save=()=>{setCompany(form);setTemplate(tpl);setSaved(true);setTimeout(()=>setSaved(false),2500)};
  const handleLogo=(e)=>{
    const file=e.target.files[0]; if(!file)return;
    const reader=new FileReader();
    reader.onload=ev=>{
      setRawImage(ev.target.result);
      setCropModal(true);
    };
    reader.readAsDataURL(file);
  };
  const applyCrop=(shape)=>{
    const img=new Image();
    img.onload=()=>{
      const size=Math.min(img.width,img.height);
      const canvas=document.createElement("canvas");
      canvas.width=300; canvas.height=300;
      const ctx=canvas.getContext("2d");
      if(shape==="circle"){
        ctx.beginPath();ctx.arc(150,150,150,0,Math.PI*2);ctx.clip();
      } else if(shape==="rounded"){
        const r=60;
        ctx.beginPath();ctx.moveTo(r,0);ctx.lineTo(300-r,0);ctx.quadraticCurveTo(300,0,300,r);
        ctx.lineTo(300,300-r);ctx.quadraticCurveTo(300,300,300-r,300);
        ctx.lineTo(r,300);ctx.quadraticCurveTo(0,300,0,300-r);
        ctx.lineTo(0,r);ctx.quadraticCurveTo(0,0,r,0);ctx.closePath();ctx.clip();
      }
      const ox=(img.width-size)/2, oy=(img.height-size)/2;
      ctx.drawImage(img,ox,oy,size,size,0,0,300,300);
      setForm(p=>({...p,logo:canvas.toDataURL("image/png"),logoShape:shape}));
      setCropModal(false);setRawImage(null);
    };
    img.src=rawImage;
  };
  const pp=tpl.primaryColor||form.primaryColor;
  const pa=tpl.accentColor||form.accentColor;
  const pf=tpl.font||"Montserrat";
  const hdrPrev=tpl.layout==="modern"?{background:pp,padding:"18px 22px",borderRadius:"7px 7px 0 0"}
    :tpl.layout==="minimal"?{borderBottom:`2px solid ${pp}`,paddingBottom:14}
    :{borderBottom:`3px solid ${pp}`,paddingBottom:14};
  const ptc=tpl.layout==="modern"?"#fff":pp;
  const psc=tpl.layout==="modern"?"rgba(255,255,255,.7)":"#888";
  const Tab=({id,label,ico})=>(
    <button onClick={()=>setTab(id)} className={`btn btn-sm ${tab===id?"btn-pri":"btn-sec"}`} style={{gap:6}}>
      <IC n={ico} s={13}/>{label}
    </button>
  );
  return (
    <div className="page-in">
      <PageHdr title="Configuración" sub="Empresa, plantillas, logo y opciones globales" icon="set"
        actions={<div style={{display:"flex",gap:10,alignItems:"center"}}>
          {saved&&<span style={{color:"var(--ok)",fontSize:12,fontWeight:600}}>✓ Guardado</span>}
          <button className="btn btn-pri" onClick={save}><IC n="ok" s={15}/>Guardar todo</button>
        </div>}/>
      <div className="tab-row" style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
        <Tab id="empresa" label="Empresa" ico="clients"/>
        <Tab id="logo" label="Logo e Imagen" ico="img"/>
        <Tab id="plantilla" label="Plantilla PDF" ico="inv"/>
        <Tab id="textos" label="Textos" ico="qt"/>
        <Tab id="numeracion" label="Numeración" ico="set"/>
        <Tab id="datos" label="Copia de seguridad" ico="dl"/>
      </div>

      {/* EMPRESA */}
      {tab==="datos"&&<div className="card">
        <h3 style={{fontSize:14,marginBottom:8}}>Copia de seguridad</h3>
        <p style={{color:"var(--txt2)",fontSize:13,marginBottom:16,maxWidth:520}}>Descarga todos tus datos (clientes, productos, facturas, presupuestos y ajustes) en un archivo JSON. Guárdalo en un sitio seguro: es tu red de seguridad ante cualquier imprevisto.</p>
        <button className="btn btn-pri" onClick={()=>{exportAll&&exportAll();toast("Copia descargada ✔","ok")}}><IC n="dl" s={15}/>Descargar copia (.json)</button>
      </div>}
      {tab==="empresa"&&<div className="card">
        <h3 style={{fontSize:14,marginBottom:18}}>Datos de la Empresa</h3>
        <div className="fgrid">
          <div><label>Nombre *</label><input value={form.name} onChange={e=>setForm(p=>({...p,name:e.target.value}))}/></div>
          <div><label>NIF / CIF *</label><input value={form.nif} onChange={e=>setForm(p=>({...p,nif:e.target.value}))}/></div>
          <div className="ffull"><label>Dirección completa</label><input value={form.address} onChange={e=>setForm(p=>({...p,address:e.target.value}))}/></div>
          <div><label>Teléfono</label><input value={form.phone} onChange={e=>setForm(p=>({...p,phone:e.target.value}))}/></div>
          <div><label>Email</label><input type="email" value={form.email} onChange={e=>setForm(p=>({...p,email:e.target.value}))}/></div>
          <div><label>Sitio Web</label><input value={form.web} onChange={e=>setForm(p=>({...p,web:e.target.value}))}/></div>
        </div>
        <div className="divider"/>
        <h3 style={{fontSize:14,marginBottom:14}}>IVA por defecto</h3>
        <div style={{maxWidth:280}}>
          <select value={form.ivaDefault} onChange={e=>setForm(p=>({...p,ivaDefault:parseFloat(e.target.value)}))}>
            <option value={0}>0% — Exento</option><option value={4}>4% — Superreducido</option><option value={10}>10% — Reducido</option><option value={21}>21% — General</option>
          </select>
        </div>
      </div>}

      {/* LOGO */}
      {tab==="logo"&&<div className="card">
        <h3 style={{fontSize:14,marginBottom:6}}>Logo de la Empresa</h3>
        <p style={{color:"var(--txt2)",fontSize:13,marginBottom:20}}>El logo aparecerá en facturas, presupuestos, catálogos y en la barra superior.</p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20}}>
          <div>
            {/* Upload zone */}
            <div style={{border:`2px dashed var(--bdr)`,borderRadius:12,padding:32,textAlign:"center",cursor:"pointer",transition:"var(--tr)",background:"var(--sur2)",minHeight:140,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}
              onClick={()=>logoRef.current.click()}
              onMouseEnter={e=>e.currentTarget.style.borderColor="var(--pri)"}
              onMouseLeave={e=>e.currentTarget.style.borderColor="var(--bdr)"}>
              {form.logo
                ?<img src={form.logo} style={{maxHeight:90,maxWidth:"100%",objectFit:"contain",borderRadius:form.logoShape==="circle"?"50%":form.logoShape==="rounded"?"18px":"6px"}} alt="logo"/>
                :<><div style={{fontSize:40,marginBottom:12}}>🖼️</div>
                  <div style={{fontWeight:600,color:"var(--txt2)",marginBottom:6}}>Haz clic para subir tu logo</div>
                  <div style={{fontSize:12,color:"var(--txt3)"}}>PNG, JPG · Recomendado: fondo transparente</div></>
              }
            </div>
            <input ref={logoRef} type="file" accept="image/*" style={{display:"none"}} onChange={handleLogo}/>
            <div style={{display:"flex",gap:8,marginTop:12}}>
              <button className="btn btn-sec btn-sm" style={{flex:1}} onClick={()=>logoRef.current.click()}><IC n="img" s={13}/>Subir logo</button>
              {form.logo&&<button className="btn btn-err btn-sm" onClick={()=>setForm(p=>({...p,logo:null,logoShape:"square"}))}><IC n="del" s={13}/>Quitar</button>}
            </div>
            {/* Shape selector */}
            {form.logo&&(
              <div style={{marginTop:16,padding:"14px",background:"var(--sur2)",borderRadius:10}}>
                <label style={{marginBottom:10}}>Forma del logo</label>
                <div style={{display:"flex",gap:8}}>
                  {[
                    {k:"square",l:"Cuadrado",r:"6px"},
                    {k:"rounded",l:"Redondeado",r:"16px"},
                    {k:"circle",l:"Circular",r:"50%"},
                  ].map(s=>(
                    <button key={s.k}
                      onClick={()=>{setForm(p=>({...p,logoShape:s.k}));}}
                      style={{flex:1,padding:"10px 6px",borderRadius:8,border:`2px solid ${(form.logoShape||"square")===s.k?"var(--pri)":"var(--bdr)"}`,background:(form.logoShape||"square")===s.k?"var(--pri-bg)":"var(--sur)",cursor:"pointer",fontFamily:"inherit",display:"flex",flexDirection:"column",alignItems:"center",gap:6,transition:"var(--tr)"}}>
                      <div style={{width:28,height:28,background:"var(--pri)",borderRadius:s.r,opacity:.8}}/>
                      <span style={{fontSize:10,fontWeight:700,color:(form.logoShape||"square")===s.k?"var(--pri)":"var(--txt3)"}}>{s.l}</span>
                    </button>
                  ))}
                </div>
                <p style={{fontSize:11,color:"var(--txt3)",marginTop:8}}>La forma también se aplica en la barra superior y el avatar de la app.</p>
              </div>
            )}
          </div>
          <div>
            <label style={{marginBottom:12}}>Vista previa</label>
            {/* App topbar preview */}
            <div style={{background:"var(--bg2)",borderRadius:8,padding:"10px 16px",marginBottom:12,display:"flex",alignItems:"center",gap:10,border:"1px solid var(--bdr)"}}>
              <span style={{fontSize:11,color:"var(--txt3)",flex:1}}>Barra superior →</span>
              {form.logo?(
                <div style={{width:32,height:32,borderRadius:form.logoShape==="circle"?"50%":form.logoShape==="rounded"?"8px":"6px",overflow:"hidden",border:"2px solid var(--bdr)"}}>
                  <img src={form.logo} style={{width:"100%",height:"100%",objectFit:"cover"}} alt=""/>
                </div>
              ):(
                <div style={{width:32,height:32,borderRadius:"50%",background:"var(--grad)",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:800,fontSize:13}}>
                  {(form.name||"E").charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            {/* Invoice preview */}
            <label style={{marginBottom:8}}>Vista previa en factura</label>
            <div style={{background:"#fff",borderRadius:8,padding:20,fontFamily:pf}}>
              {form.logo&&<img src={form.logo} style={{maxHeight:52,maxWidth:150,objectFit:"contain",marginBottom:10,display:"block",borderRadius:form.logoShape==="circle"?"50%":form.logoShape==="rounded"?"10px":"4px"}} alt="logo"/>}
              <div style={{fontSize:16,fontWeight:900,color:pp}}>{form.name}</div>
              <div style={{fontSize:10,color:"#888",marginTop:4,lineHeight:1.7}}>{form.address}<br/>NIF: {form.nif}</div>
            </div>
          </div>
        </div>
        {/* Crop modal */}
        {cropModal&&rawImage&&(
          <div className="overlay" onClick={e=>e.target===e.currentTarget&&setCropModal(false)}>
            <div className="modal" style={{maxWidth:480}}>
              <div className="mhdr">
                <h2 style={{fontSize:17}}>✂️ Recortar logo</h2>
                <button className="ico-btn" onClick={()=>setCropModal(false)}><IC n="x" s={17}/></button>
              </div>
              <div className="mbdy" style={{textAlign:"center"}}>
                <p style={{color:"var(--txt2)",fontSize:13,marginBottom:20}}>Elige la forma para recortar tu logo. Se recortará centrado en cuadrado.</p>
                <div style={{marginBottom:20,background:"var(--sur2)",borderRadius:12,padding:16,display:"flex",justifyContent:"center"}}>
                  <img src={rawImage} style={{maxHeight:160,maxWidth:"100%",objectFit:"contain",borderRadius:8}} alt="preview"/>
                </div>
                <div style={{display:"flex",gap:10,justifyContent:"center"}}>
                  {[
                    {k:"square",l:"Cuadrado",icon:"⬛",desc:"Sin recorte de forma"},
                    {k:"rounded",l:"Redondeado",icon:"🔲",desc:"Bordes redondeados"},
                    {k:"circle",l:"Circular",icon:"⭕",desc:"Recorte circular"},
                  ].map(s=>(
                    <button key={s.k} onClick={()=>applyCrop(s.k)}
                      style={{flex:1,padding:"16px 10px",borderRadius:12,border:"2px solid var(--bdr)",background:"var(--sur2)",cursor:"pointer",fontFamily:"inherit",display:"flex",flexDirection:"column",alignItems:"center",gap:6,transition:"var(--tr)"}}
                      onMouseEnter={e=>{e.currentTarget.style.borderColor="var(--pri)";e.currentTarget.style.background="var(--pri-bg)"}}
                      onMouseLeave={e=>{e.currentTarget.style.borderColor="var(--bdr)";e.currentTarget.style.background="var(--sur2)"}}>
                      <span style={{fontSize:28}}>{s.icon}</span>
                      <span style={{fontSize:13,fontWeight:700,color:"var(--txt)"}}>{s.l}</span>
                      <span style={{fontSize:10,color:"var(--txt3)"}}>{s.desc}</span>
                    </button>
                  ))}
                </div>
                <button className="btn btn-sec" style={{marginTop:16}} onClick={()=>{setForm(p=>({...p,logo:rawImage,logoShape:"square"}));setCropModal(false);setRawImage(null);}}>
                  Usar tal cual (sin recorte)
                </button>
              </div>
            </div>
          </div>
        )}
      </div>}

      {/* PLANTILLA */}
      {tab==="plantilla"&&<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,alignItems:"start"}}>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div className="card">
            <h3 style={{fontSize:13,marginBottom:14}}>Estilo de Cabecera</h3>
            {LAYOUTS.map(l=>(
              <button key={l.k} onClick={()=>setTpl(p=>({...p,layout:l.k}))} style={{display:"flex",flexDirection:"column",width:"100%",padding:"11px 14px",borderRadius:8,marginBottom:6,background:tpl.layout===l.k?"var(--pri-bg)":"var(--sur2)",borderLeft:`4px solid ${tpl.layout===l.k?"var(--pri)":"var(--bdr)"}`,border:"none",cursor:"pointer",fontFamily:"inherit",textAlign:"left",transition:"var(--tr)"}}>
                <span style={{fontWeight:700,fontSize:13,color:tpl.layout===l.k?"var(--pri)":"var(--txt)"}}>{l.l}</span>
                <span style={{fontSize:11,color:"var(--txt3)",marginTop:2}}>{l.d}</span>
              </button>
            ))}
          </div>
          <div className="card">
            <h3 style={{fontSize:13,marginBottom:14}}>Colores</h3>
            <div style={{display:"flex",flexDirection:"column",gap:12}}>
              <div>
                <label>Color principal</label>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <input type="color" value={tpl.primaryColor} onChange={e=>setTpl(p=>({...p,primaryColor:e.target.value}))} style={{width:48,height:38,padding:3,cursor:"pointer",borderRadius:6,border:"1px solid var(--bdr)",background:"none"}}/>
                  <input value={tpl.primaryColor} onChange={e=>setTpl(p=>({...p,primaryColor:e.target.value}))} style={{flex:1}}/>
                </div>
              </div>
              <div>
                <label>Color de acento</label>
                <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <input type="color" value={tpl.accentColor} onChange={e=>setTpl(p=>({...p,accentColor:e.target.value}))} style={{width:48,height:38,padding:3,cursor:"pointer",borderRadius:6,border:"1px solid var(--bdr)",background:"none"}}/>
                  <input value={tpl.accentColor} onChange={e=>setTpl(p=>({...p,accentColor:e.target.value}))} style={{flex:1}}/>
                </div>
              </div>
              <div>
                <label>Paletas rápidas</label>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {PALETTES.map(c=>(
                    <button key={c.n} onClick={()=>setTpl(p=>({...p,primaryColor:c.p,accentColor:c.a}))} style={{padding:"5px 10px",borderRadius:6,border:"1px solid var(--bdr)",cursor:"pointer",fontFamily:"inherit",fontSize:11,fontWeight:600,background:"var(--sur2)",color:"var(--txt2)",display:"flex",alignItems:"center",gap:5}}>
                      <span style={{display:"flex",gap:2}}><span style={{width:10,height:10,borderRadius:"50%",background:c.p,display:"inline-block"}}/><span style={{width:10,height:10,borderRadius:"50%",background:c.a,display:"inline-block"}}/></span>{c.n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="card">
            <h3 style={{fontSize:13,marginBottom:12}}>Tipografía</h3>
            <select value={tpl.font} onChange={e=>setTpl(p=>({...p,font:e.target.value}))}>
              {FONTS.map(f=><option key={f} value={f} style={{fontFamily:f}}>{f}</option>)}
            </select>
            <div style={{marginTop:10,padding:"10px 13px",background:"var(--sur2)",borderRadius:6,fontFamily:pf,fontSize:14,color:"var(--txt)"}}>
              Ejemplo en <strong>{pf}</strong>: 1.234,56 €
            </div>
          </div>
        </div>
        {/* Preview */}
        <div className="card" style={{position:"sticky",top:72}}>
          <h3 style={{fontSize:13,marginBottom:14}}>👁 Vista previa</h3>
          <div style={{background:"#fff",borderRadius:8,padding:22,fontFamily:pf,fontSize:12,color:"#111",overflow:"hidden"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",...hdrPrev}}>
              <div>
                {form.logo&&<img src={form.logo} style={{maxHeight:36,maxWidth:110,objectFit:"contain",marginBottom:6,display:"block"}} alt=""/>}
                <div style={{fontSize:16,fontWeight:900,color:ptc}}>{form.name||"Tu Empresa"}</div>
                <div style={{fontSize:10,color:psc,marginTop:3,lineHeight:1.6}}>{form.address||"Tu dirección"}<br/>NIF: {form.nif||"B12345678"}</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:18,fontWeight:900,color:ptc,letterSpacing:2}}>FACTURA</div>
                <div style={{fontSize:12,fontWeight:700,color:tpl.layout==="modern"?"rgba(255,255,255,.85)":pa,marginTop:3}}>{tpl.invoicePrefix||"FAC"}-2025-0001</div>
              </div>
            </div>
            <table style={{width:"100%",borderCollapse:"collapse",marginTop:16}}>
              <thead><tr style={{background:pp,color:"#fff"}}>
                <th style={{padding:"7px 10px",fontSize:9,textAlign:"left",textTransform:"uppercase"}}>Descripción</th>
                <th style={{padding:"7px 10px",fontSize:9,textAlign:"right"}}>Total</th>
              </tr></thead>
              <tbody><tr style={{background:"#f8f9fa"}}>
                <td style={{padding:"7px 10px",fontWeight:700}}>Consultoría Web</td>
                <td style={{padding:"7px 10px",textAlign:"right",fontWeight:700}}>544,50 €</td>
              </tr></tbody>
            </table>
            <div style={{display:"flex",justifyContent:"flex-end",marginTop:10}}>
              <div style={{background:pp,color:"#fff",padding:"9px 14px",borderRadius:5,display:"flex",justifyContent:"space-between",gap:24,fontSize:13,fontWeight:900}}>
                <span>TOTAL</span><span style={{color:pa}}>544,50 €</span>
              </div>
            </div>
          </div>
        </div>
      </div>}

      {/* TEXTOS */}
      {tab==="textos"&&<div className="card">
        <h3 style={{fontSize:14,marginBottom:6}}>Textos Personalizados del PDF</h3>
        <p style={{color:"var(--txt2)",fontSize:13,marginBottom:22}}>Aparecen en todas las facturas y presupuestos generados.</p>
        <div style={{display:"flex",flexDirection:"column",gap:18}}>
          <div><label>Texto adicional de cabecera</label><p style={{fontSize:11,color:"var(--txt3)",marginBottom:6}}>Ej: certificaciones, slogan corporativo</p><textarea value={tpl.customHeader} onChange={e=>setTpl(p=>({...p,customHeader:e.target.value}))} rows={2} placeholder="Empresa certificada ISO 9001 · Miembro de la Cámara de Comercio"/></div>
          <div><label>Información de pago</label><p style={{fontSize:11,color:"var(--txt3)",marginBottom:6}}>IBAN, Bizum, condiciones de pago…</p><textarea value={tpl.paymentInfo} onChange={e=>setTpl(p=>({...p,paymentInfo:e.target.value}))} rows={3} placeholder="Transferencia a IBAN ES00 0000 0000 0000 0000 0000&#10;Concepto: número de factura&#10;Bizum: 666 000 000"/></div>
          <div><label>Pie de página principal</label><p style={{fontSize:11,color:"var(--txt3)",marginBottom:6}}>Vacío = usa datos de empresa automáticamente</p><input value={tpl.footerText} onChange={e=>setTpl(p=>({...p,footerText:e.target.value}))} placeholder={`${form.name} · ${form.email} · ${form.web}`}/></div>
          <div><label>Línea legal / aviso adicional</label><textarea value={tpl.customFooter} onChange={e=>setTpl(p=>({...p,customFooter:e.target.value}))} rows={2} placeholder="Según la LOPD sus datos están protegidos. Plazo reclamación: 30 días."/></div>
        </div>
      </div>}

      {/* NUMERACIÓN */}
      {tab==="numeracion"&&<div className="card">
        <h3 style={{fontSize:14,marginBottom:6}}>Numeración Automática</h3>
        <p style={{color:"var(--txt2)",fontSize:13,marginBottom:22}}>Formato: <code style={{background:"var(--sur2)",padding:"2px 7px",borderRadius:4}}>PREFIJO-AÑO-NÚMERO</code></p>
        <div className="fgrid">
          <div><label>Prefijo para Facturas</label><input value={tpl.invoicePrefix} onChange={e=>setTpl(p=>({...p,invoicePrefix:e.target.value.toUpperCase()}))} placeholder="FAC" style={{fontFamily:"monospace",fontSize:16,fontWeight:700}}/><div style={{marginTop:7,fontSize:12,color:"var(--txt3)"}}>Vista previa: <strong style={{color:"var(--pri)"}}>{tpl.invoicePrefix||"FAC"}-{new Date().getFullYear()}-0001</strong></div></div>
          <div><label>Prefijo para Presupuestos</label><input value={tpl.quotePrefix} onChange={e=>setTpl(p=>({...p,quotePrefix:e.target.value.toUpperCase()}))} placeholder="PRE" style={{fontFamily:"monospace",fontSize:16,fontWeight:700}}/><div style={{marginTop:7,fontSize:12,color:"var(--txt3)"}}>Vista previa: <strong style={{color:"var(--acc)"}}>{tpl.quotePrefix||"PRE"}-{new Date().getFullYear()}-0001</strong></div></div>
        </div>
      </div>}
    </div>
  );
};

