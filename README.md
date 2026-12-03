# Clienfy v2

CRM + facturación + presupuestos multi-empresa (React 19 + Vite + Firebase Auth/Firestore).

## Puesta en marcha
1. `npm install`
2. Copia `.env.example` → `.env.local` y pon las claves de tu proyecto Firebase
   (puedes reutilizar el mismo proyecto que la v1: la estructura de datos es compatible).
3. `npm run dev`

## Seguridad
Publica `firestore.rules` en tu proyecto (Firebase Console → Firestore → Reglas): cada usuario solo accede a su empresa.

## Estructura
`src/lib` (utils, firebase, plantillas PDF) · `src/hooks.js` · `src/components` · `src/pages` · `src/screens` · `src/index.css` (tokens de diseño)

## Funciones
- **Autoguardado de borradores**: clientes, productos, facturas y presupuestos se guardan solos mientras escribes (en este navegador). Si cierras el formulario o la pestaña, al volver aparece un aviso «Continuar / Descartar». Caducan a los 30 días.
- Duplicar facturas y presupuestos · Exportar a CSV (Excel) · Copia de seguridad JSON (Configuración)
- Dashboard con facturas vencidas y mejores clientes
