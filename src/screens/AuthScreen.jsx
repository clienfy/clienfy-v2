import { useState } from "react";
import { LOGO } from "../lib/utils";
import { fbAuth } from "../lib/firebase";
import { toast } from "../components/ui";

const FEATS = [["👥", "Clientes y contactos siempre a mano"], ["🧾", "Facturas y presupuestos en segundos"], ["📈", "Tu negocio de un vistazo, en el móvil o el PC"]];

export const AuthScreen = () => {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPwd, setShowPwd] = useState(false);

  const submit = async (e) => {
    e?.preventDefault();
    setError(""); setLoading(true);
    try {
      if (mode === "login") await fbAuth.signIn(email.trim(), password);
      else if (mode === "register") {
        if (!companyName.trim()) throw new Error("El nombre de empresa es obligatorio");
        if (password.length < 6) throw new Error("La contraseña debe tener al menos 6 caracteres");
        await fbAuth.register(email.trim(), password, companyName.trim());
      } else {
        await fbAuth.resetPassword(email.trim());
        setMode("login");
        toast("Te hemos enviado un email para recuperar la contraseña.", "ok");
      }
    } catch (err) { setError(err.message || "Error desconocido"); }
    setLoading(false);
  };
  const go = (m) => { setMode(m); setError(""); };
  const titles = { login: ["Bienvenido de nuevo", "Accede al panel de tu empresa."], register: ["Crea tu empresa", "Tu espacio privado, listo en un minuto."], reset: ["Recupera tu acceso", "Te enviaremos un enlace por email."] };

  return (
    <div className="auth">
      <aside className="auth-hero">
        <div style={{ position: "relative", zIndex: 1 }}>
          <img src={LOGO} alt="Clienfy" />
          <h2>Gestiona tu negocio sin complicarte.</h2>
          <p>CRM, facturación y presupuestos en un único lugar, con los datos de cada empresa totalmente aislados.</p>
        </div>
        <div className="auth-feat">{FEATS.map(([i, t]) => <div key={t}><b>{i}</b>{t}</div>)}</div>
      </aside>
      <main className="auth-form">
        <form className="auth-card" onSubmit={submit}>
          <h1>{titles[mode][0]}</h1>
          <p className="sub">{titles[mode][1]}</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {mode === "register" && <div><label htmlFor="cn">Nombre de tu empresa</label><input id="cn" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ej: Fontanería García S.L." /></div>}
            <div><label htmlFor="em">Email</label><input id="em" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@empresa.com" /></div>
            {mode !== "reset" && (
              <div><label htmlFor="pw">Contraseña</label>
                <div style={{ position: "relative" }}>
                  <input id="pw" type={showPwd ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "register" ? "Mínimo 6 caracteres" : "Tu contraseña"} style={{ paddingRight: 70 }} />
                  <button type="button" className="link" onClick={() => setShowPwd((p) => !p)} style={{ position: "absolute", right: 14, top: 11, fontSize: 12 }}>{showPwd ? "Ocultar" : "Mostrar"}</button>
                </div>
              </div>
            )}
            {error && <div role="alert" style={{ background: "var(--err-bg)", border: "1px solid var(--err-bdr)", borderRadius: 9, padding: "10px 14px", fontSize: 13, color: "var(--err)", fontWeight: 600 }}>{error}</div>}
            <button type="submit" disabled={loading || !email || (mode !== "reset" && !password)} className="btn btn-pri" style={{ width: "100%", justifyContent: "center", padding: 13, fontSize: 14 }}>
              {loading ? "Procesando…" : mode === "login" ? "Entrar" : mode === "register" ? "Crear empresa y entrar" : "Enviar enlace"}
            </button>
          </div>
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
            {mode === "login" && <>
              <button type="button" className="link" onClick={() => go("reset")}>¿Olvidaste tu contraseña?</button>
              <span style={{ fontSize: 13, color: "var(--txt2)" }}>¿Sin cuenta? <button type="button" className="link" onClick={() => go("register")}>Crear empresa gratis</button></span>
            </>}
            {mode !== "login" && <button type="button" className="link" onClick={() => go("login")}>← Volver al acceso</button>}
          </div>
          <p style={{ marginTop: 34, textAlign: "center", fontSize: 11, color: "var(--txt3)" }}>© {new Date().getFullYear()} Clienfy · Creado por Jose Luis Maya</p>
        </form>
      </main>
    </div>
  );
};
