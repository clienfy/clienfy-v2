// ─── UTILS ───────────────────────────────────────────────────────────────────
export const uid = () => `${Date.now()}-${Math.random().toString(36).substr(2,9)}`;
export const fmt = (n) => new Intl.NumberFormat("es-ES",{style:"currency",currency:"EUR"}).format(n||0);
export const fdate = (d) => d ? new Date(d).toLocaleDateString("es-ES") : "—";
export const nextNum = (list, prefix="FAC") => {
  const year = new Date().getFullYear();
  const re = new RegExp(`^${prefix}-${year}-(\\d{1,3})$`);
  const n = Math.max(0,...list.map(x=>parseInt((x.number||"").trim().match(re)?.[1])||0))+1;
  return `${prefix}-${year}-${String(n).padStart(4,"0")}`;
};
export const calcDoc = (doc, hasIva=true) => {
  const items = (doc.items||[]).map(item => {
    const base = (Number(item.qty)||0)*(Number(item.price)||0)*(1-(Number(item.discount)||0)/100);
    const ivaAmt = hasIva ? base*(item.iva||0)/100 : 0;
    return {...item, base, ivaAmt, total: base+ivaAmt};
  });
  return {items, subtotal:items.reduce((s,i)=>s+i.base,0), totalIva:items.reduce((s,i)=>s+i.ivaAmt,0), total:items.reduce((s,i)=>s+i.total,0)};
};

// ─── DATOS DEMO ───────────────────────────────────────────────────────────────
export const D_COMPANY = {name:"Mi Empresa S.L.",nif:"B12345678",address:"Calle Principal 1, 28001 Madrid",phone:"+34 600 000 000",email:"info@miempresa.com",web:"www.miempresa.com",ivaDefault:21,logo:null,primaryColor:"#1d6ef5",accentColor:"#11c48a"};
export const D_TEMPLATE = {layout:"classic",font:"Montserrat",primaryColor:"#1d6ef5",accentColor:"#11c48a",invoicePrefix:"FAC",quotePrefix:"PRE",customHeader:"",paymentInfo:"",footerText:"",customFooter:""};
export const D_CLIENTS = [
  {id:"c1",name:"Carlos Martínez",company:"Tech Solutions S.L.",email:"carlos@tech.com",phone:"666111222",address:"Av. Tecnología 5, Madrid",nif:"A12345678",hasIva:true},
  {id:"c2",name:"Ana García",company:"Diseño Creativo",email:"ana@diseno.com",phone:"666333444",address:"Calle Arte 12, Barcelona",nif:"B87654321",hasIva:false},
  {id:"c3",name:"Pedro López",company:"Constructora López",email:"pedro@construc.com",phone:"666555666",address:"Polígono Industrial 8, Valencia",nif:"C11223344",hasIva:true},
];
export const D_PRODUCTS = [
  {id:"p1",name:"Consultoría Web",description:"Análisis y consultoría digital",price:150,iva:21,active:true,category:"Servicios"},
  {id:"p2",name:"Diseño de Logotipo",description:"Identidad corporativa completa",price:350,iva:21,active:true,category:"Diseño"},
  {id:"p3",name:"Mantenimiento Web",description:"Soporte mensual de sitio web",price:80,iva:21,active:true,category:"Servicios"},
  {id:"p4",name:"Licencia Software Pro",description:"Licencia anual de gestión",price:499,iva:21,active:true,category:"Licencias"},
];
export const D_INVOICES = [
  {id:"i1",number:"FAC-2024-0001",type:"invoice",clientId:"c1",date:"2024-03-01",dueDate:"2024-03-31",status:"paid",items:[{id:"l1",productId:"p1",name:"Consultoría Web",qty:3,price:150,iva:21,discount:0}],notes:"Gracias por su confianza."},
  {id:"i2",number:"FAC-2024-0002",type:"invoice",clientId:"c3",date:"2024-03-15",dueDate:"2024-04-15",status:"pending",items:[{id:"l2",productId:"p2",name:"Diseño de Logotipo",qty:1,price:350,iva:21,discount:10},{id:"l3",productId:"p3",name:"Mantenimiento Web",qty:2,price:80,iva:21,discount:0}],notes:""},
];
export const D_QUOTES = [
  {id:"q1",number:"PRE-2024-0001",type:"quote",clientId:"c2",date:"2024-03-20",dueDate:"2024-04-20",status:"pending",items:[{id:"l4",productId:"p4",name:"Licencia Software Pro",qty:2,price:499,iva:21,discount:5}],notes:"Válido 30 días."},
];
export const LOGO = `${import.meta.env.BASE_URL}logo.jpg`;

// Fecha local en formato YYYY-MM-DD (toISOString() usa UTC y a primera hora devolvía el día anterior)
export const todayISO = (plusDays = 0) => {
  const d = new Date(); d.setDate(d.getDate() + plusDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
