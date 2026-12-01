// Base URL of the SDEV Live server's HTTP API. Empty = same origin (the Node
// server serves the site). When the site is on a static host such as
// Cloudflare Pages, set VITE_API_URL (and VITE_SYNC_URL) to the server.
export const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) ?? '').replace(/\/+$/, '');
export const apiUrl = (path: string) => `${API_BASE}${path}`;
