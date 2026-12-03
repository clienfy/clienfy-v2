import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";

// Tema: preferencia guardada o la del sistema
try {
  const saved = localStorage.getItem("clienfy-theme");
  const dark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
} catch { /* ignore */ }

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
