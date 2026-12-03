// ═══════════════════════════════════════════════════════════════
// CLIENFY — capa Firebase (SDK modular, tree-shaken desde npm)
// Misma estructura de datos que la v1:
//   users/{uid}
//   companies/{companyId}/_meta/{config|template|categories}
//   companies/{companyId}/{clients|products|invoices|quotes}/{id}
// ═══════════════════════════════════════════════════════════════
import { initializeApp } from "firebase/app";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut, updateProfile, browserLocalPersistence, setPersistence,
} from "firebase/auth";
import {
  getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDoc, getDocs, setDoc, writeBatch, serverTimestamp,
} from "firebase/firestore";
import { uid } from "./utils";

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const firebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

let app, auth, db;
if (firebaseConfigured) {
  app = initializeApp(config);
  auth = getAuth(app);
  // caché local persistente: se puede consultar y editar sin conexión; se sincroniza al volver
  try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); }
  catch { db = getFirestore(app); }
  setPersistence(auth, browserLocalPersistence).catch(() => {});
}

const AUTH_MSGS = {
  "auth/wrong-password": "Contraseña incorrecta.",
  "auth/invalid-credential": "Email o contraseña incorrectos.",
  "auth/user-not-found": "No existe ninguna cuenta con ese email.",
  "auth/too-many-requests": "Demasiados intentos. Espera unos minutos.",
  "auth/invalid-email": "El formato del email no es válido.",
  "auth/email-already-in-use": "Ya existe una cuenta con ese email.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
  "auth/network-request-failed": "Sin conexión a internet. Revisa tu red.",
};
const authError = (e, fallback) => Object.assign(new Error(AUTH_MSGS[e.code] || fallback), { code: e.code });

export const fbAuth = {
  onChange(cb) {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return cb(null);
      let profile = {};
      try {
        const snap = await getDoc(doc(db, "users", fbUser.uid));
        if (snap.exists()) profile = snap.data();
      } catch (e) { console.warn("Clienfy: no se pudo leer el perfil", e); }
      cb({
        uid: fbUser.uid,
        email: fbUser.email,
        displayName: profile.companyName || fbUser.displayName || fbUser.email,
        companyId: profile.companyId || fbUser.uid,
        role: profile.role || "admin",
      });
    });
  },
  async signIn(email, password) {
    try { return await signInWithEmailAndPassword(auth, email, password); }
    catch (e) { throw authError(e, "Error al iniciar sesión. Inténtalo de nuevo."); }
  },
  async register(email, password, companyName) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const id = cred.user.uid; // uid = companyId → aislamiento total
      await updateProfile(cred.user, { displayName: companyName });
      await setDoc(doc(db, "users", id), { email, companyName, companyId: id, role: "admin", createdAt: serverTimestamp() });
      const meta = (n) => doc(db, "companies", id, "_meta", n);
      const batch = writeBatch(db);
      batch.set(meta("config"), { name: companyName, nif: "", address: "", phone: "", email, web: "", ivaDefault: 21, logo: null, primaryColor: "#1d6ef5", accentColor: "#11c48a", createdAt: serverTimestamp() });
      batch.set(meta("template"), { layout: "classic", font: "Montserrat", primaryColor: "#1d6ef5", accentColor: "#11c48a", invoicePrefix: "FAC", quotePrefix: "PRE", customHeader: "", paymentInfo: "", footerText: "", customFooter: "" });
      await batch.commit();
      return cred;
    } catch (e) { throw authError(e, "Error al crear la cuenta."); }
  },
  async resetPassword(email) {
    try { await sendPasswordResetEmail(auth, email); }
    catch (e) { throw authError(e, "Error al enviar el email."); }
  },
  signOut: () => signOut(auth),
};

// ── Firestore ────────────────────────────────────────────────────
const col = (companyId, name) => collection(db, "companies", companyId, name);
const metaDoc = (companyId, id) => doc(db, "companies", companyId, "_meta", id);

export const fbDB = {
  async getCollection(companyId, name) {
    const snap = await getDocs(col(companyId, name));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async getMeta(companyId, id) {
    const snap = await getDoc(metaDoc(companyId, id));
    return snap.exists() ? snap.data() : null;
  },
  async setMeta(companyId, id, data) {
    await setDoc(metaDoc(companyId, id), data, { merge: true });
  },
  /**
   * Sincroniza SOLO lo que cambió entre `prev` y `next` (por id).
   * v1 borraba y reescribía la colección entera en cada cambio: lento, caro y
   * con riesgo de perder datos si fallaba a medias (y rompía a partir de 500 docs).
   */
  async syncCollection(companyId, name, prev, next) {
    const prevMap = new Map(prev.map((x) => [x.id, JSON.stringify(x)]));
    const ops = [];
    const nextIds = new Set();
    for (const item of next) {
      const id = item.id || uid();
      nextIds.add(id);
      if (prevMap.get(id) !== JSON.stringify({ ...item, id })) {
        const { id: _omit, ...data } = item;
        ops.push((b) => b.set(doc(col(companyId, name), id), data));
      }
    }
    for (const p of prev) if (!nextIds.has(p.id)) ops.push((b) => b.delete(doc(col(companyId, name), p.id)));
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      ops.slice(i, i + 400).forEach((op) => op(batch));
      await batch.commit();
    }
  },
};
