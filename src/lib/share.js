// Utilidades para enviar por WhatsApp / email con el contacto ya rellenado
export const phoneDigits = (raw, defaultCountry = "34") => {
  let d = String(raw || "").replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+")) return d.slice(1).replace(/\D/g, "");
  d = d.replace(/\D/g, "");
  if (d.startsWith("00")) return d.slice(2);
  if (d.length === 9) return defaultCountry + d; // móvil/fijo español sin prefijo
  return d;
};
export const waLink = (phone, text) => {
  const p = phoneDigits(phone);
  return `https://wa.me/${p}?text=${encodeURIComponent(text || "")}`;
};
export const mailtoLink = (to, subject, body) =>
  `mailto:${to || ""}?subject=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
export const gmailLink = (to, subject, body) =>
  `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to || "")}&su=${encodeURIComponent(subject || "")}&body=${encodeURIComponent(body || "")}`;
