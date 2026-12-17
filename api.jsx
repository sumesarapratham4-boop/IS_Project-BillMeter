import { createContext, useContext, useEffect, useState, useCallback } from 'react'
export async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith('/auth/login')) window.dispatchEvent(new Event('bm-401'))
    throw Object.assign(new Error(d.error || 'Request failed'), { status: r.status, data: d })
  }
  return d
}
const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)
export function AuthProvider({ children }) {
  const [me, setMe] = useState(undefined)
  const load = useCallback(() => api('/auth/me').then(setMe).catch(() => setMe(null)), [])
  useEffect(() => { load(); const f = () => setMe(null); window.addEventListener('bm-401', f); return () => window.removeEventListener('bm-401', f) }, [load])
  const logout = async () => { await api('/auth/logout', { method: 'POST' }).catch(() => {}); setMe(null) }
  return <Ctx.Provider value={{ me, setMe, load, logout }}>{children}</Ctx.Provider>
}
export function useApi(path) {
  const [s, set] = useState({ data: null, loading: true, error: null })
  const load = useCallback(() => api(path).then(data => set({ data, loading: false, error: null })).catch(e => set({ data: null, loading: false, error: e.message })), [path])
  useEffect(() => { set(x => ({ ...x, loading: true })); load() }, [load])
  return { ...s, reload: load }
}
