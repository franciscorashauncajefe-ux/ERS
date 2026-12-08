import { useState, useEffect } from 'react';
const BASE = import.meta.env.VITE_API || 'http://localhost:4000/api';
export const tok = () => localStorage.getItem('ers_token');
export async function api(path, { method = 'GET', body, form } = {}) {
  const r = await fetch(BASE + path, { method, headers: { ...(tok() && { Authorization: 'Bearer ' + tok() }), ...(body && { 'Content-Type': 'application/json' }) }, body: form || (body && JSON.stringify(body)) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || ('Request failed (' + r.status + ' ' + method + ' ' + path + ').' + (r.status === 404 ? ' The backend may need a restart (Ctrl+C, then npm start).' : '')));
  return d;
}
export const fileUrl = (id, dl) => `${BASE}/files/${id}?token=${tok()}${dl ? '&download=1' : ''}`;
export function useGet(path, fallback) {
  const [d, setD] = useState(fallback); const [n, setN] = useState(0);
  useEffect(() => { api(path).then(r => setD(Array.isArray(fallback) || !r ? r : { ...fallback, ...r })).catch(() => setD(fallback)); }, [path, n]);
  return [d, () => setN(x => x + 1)];
}
