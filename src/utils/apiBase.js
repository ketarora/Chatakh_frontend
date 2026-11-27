// One place that decides where the API lives.
//
// Local dev: return "" (same origin) so Vite's proxy forwards /api and /uploads
// to the live backend. The backend's CORS allow-list rejects localhost origins
// (it answers 500 with no CORS headers), which is why the catalogue never
// loaded while developing — going through the proxy removes the Origin header.
//
// Production build: the real VITE_API_URL, as before.
const envURL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");

const host = typeof window !== "undefined" ? window.location.hostname : "";
const isLocalDev = import.meta.env.DEV && (host === "localhost" || host === "127.0.0.1");

export const API_BASE = isLocalDev ? "" : envURL || "https://chatakh-creations.onrender.com";
