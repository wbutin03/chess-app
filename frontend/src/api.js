// Every API call uses this, so deploying only means changing the .env value
export const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";