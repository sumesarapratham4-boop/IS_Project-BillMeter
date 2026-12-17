import { createContext, useContext, useState, useCallback } from 'react'
import { X, CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react'
export const fmt = n => Number(n || 0).toLocaleString('en-US')
export const money = n => (n < 0 ? '-' : '') + '$' + Math.abs(Number(n || 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const dt = ts => ts ? new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
export const ago = ts => { const s = (Date.now() - new Date(ts)) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm ago' : s < 86400 ? Math.floor(s / 3600) + 'h ago' : Math.floor(s / 86400) + 'd ago' }
const TONE = { paid: 'ok', active: 'ok', succeeded: 'ok', pending: 'warn', overdue: 'bad', failed: 'bad', declined: 'bad', suspended: 'warn', cancelled: 'mute', owner: 'pro', admin: 'info', member: 'mute', superadmin: 'pro', starter: 'info', growth: 'pro', enterprise: 'pink' }

/* ---- toast ---- */
const TC = createContext(null)
export const useToast = () => useContext(TC)
export function ToastProvider({ children }) {
  const [list, set] = useState([])
  const toast = useCallback((msg, type = 'ok') => { const id = Math.random(); set(l => [...l, { id, msg, type }]); setTimeout(() => set(l => l.filter(x => x.id !== id)), 3800) }, [])
  const Icon = { ok: CheckCircle2, bad: XCircle, warn: AlertTriangle, info: Info }
  return <TC.Provider value={toast}>{children}<div className="toasts">{list.map(t => { const I = Icon[t.type]; return <div key={t.id} className={'toast ' + t.type}><I size={18} />{t.msg}</div> })}</div></TC.Provider>
}

/* ---- building blocks ---- */
export const Card = ({ className = '', children, ...p }) => <div className={'card ' + className} {...p}>{children}</div>
export const Badge = ({ tone, children }) => <span className={'badge ' + (tone || TONE[String(children).toLowerCase()] || 'mute')}>{String(children).replace('_', ' ')}</span>
export const Spinner = () => <div className="spinner-wrap"><div className="spinner" /></div>
export const Empty = ({ children }) => <p className="empty">{children}</p>
export function KPI({ icon: I, label, value, grad = 'g-main', sub }) {
  return <Card className="kpi"><div className="kpi-ic" style={{ background: `var(--${grad})` }}><I size={20} /></div><div><div className="kpi-l">{label}</div><div className="kpi-v">{value}</div>{sub && <div className="kpi-s">{sub}</div>}</div></Card>
}
export function Modal({ title, onClose, children, wide }) {
  return <div className="overlay" onMouseDown={e => e.target === e.currentTarget && onClose()}><div className={'modal ' + (wide ? 'wide' : '')}><div className="modal-h"><h3>{title}</h3><button className="icon-btn" onClick={onClose}><X size={18} /></button></div>{children}</div></div>
}
export const Field = ({ label, children, hint }) => <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
export const Avatar = ({ name = '?', i = 0 }) => <div className="avatar" style={{ background: ['var(--g-main)', 'var(--g-blue)', 'var(--g-green)', 'var(--g-amber)', 'var(--g-pink)'][i % 5] }}>{name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</div>
export function Meter({ label, value, max, unit = '', icon: I }) {
  const p = Math.min(100, value / max * 100), c = value > max ? 'bad' : p >= 80 ? 'warn' : ''
  return <Card className="meter"><div className="row"><div className="gap">{I && <I size={16} className="muted" />}<b>{label}</b></div><span className={'pct ' + c}>{Math.round(value / max * 100)}%</span></div>
    <div className="track"><div className={'fill ' + c} style={{ width: p + '%' }} /></div><div className="muted sm">{fmt(value)}{unit} of {fmt(max)}{unit}</div></Card>
}

/* ---- charts (hand-written SVG, no chart library) ---- */
export function AreaChart({ data, color = '#7c3aed', h = 200, id = 'a' }) {
  const W = 640, p = 28, max = Math.max(...data.map(d => d.value), 1) * 1.15
  const x = i => p + i * (W - p * 2) / Math.max(data.length - 1, 1), y = v => h - p - v / max * (h - p * 2)
  const line = data.map((d, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(d.value).toFixed(1)).join(' ')
  return <svg viewBox={`0 0 ${W} ${h}`} className="chart" role="img" aria-label="Usage chart"><defs><linearGradient id={'ag' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".38" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
    {[0, .5, 1].map(t => <g key={t}><line x1={p} x2={W - p} y1={y(max * t)} y2={y(max * t)} stroke="#e8eaf3" /><text x={p - 6} y={y(max * t) + 4} textAnchor="end" fontSize="10" fill="#94a3b8">{max * t >= 1000 ? Math.round(max * t / 1000) + 'k' : Math.round(max * t)}</text></g>)}
    <path d={`${line} L${x(data.length - 1)} ${h - p} L${x(0)} ${h - p}Z`} fill={`url(#ag${id})`} /><path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
    {data.map((d, i) => <circle key={i} cx={x(i)} cy={y(d.value)} r="3.5" fill="#fff" stroke={color} strokeWidth="2"><title>{d.label}: {fmt(d.value)}</title></circle>)}
    {[0, Math.floor(data.length / 2), data.length - 1].map(i => <text key={i} x={x(i)} y={h - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">{data[i]?.label}</text>)}</svg>
}
export function BarChart({ data, h = 200 }) {
  const W = 640, p = 30, max = Math.max(...data.map(d => d.value), 1) * 1.15, bw = (W - p * 2) / data.length
  return <svg viewBox={`0 0 ${W} ${h}`} className="chart" role="img" aria-label="Revenue chart"><defs><linearGradient id="bg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c3aed" /><stop offset="1" stopColor="#ec4899" /></linearGradient></defs>
    {data.map((d, i) => { const bh = d.value / max * (h - p * 2); return <g key={i}><rect x={p + i * bw + bw * .2} y={h - p - bh} width={bw * .6} height={bh} rx="8" fill="url(#bg1)"><title>{d.label}: {money(d.value)}</title></rect>
      <text x={p + i * bw + bw / 2} y={h - 10} textAnchor="middle" fontSize="11" fill="#94a3b8">{d.label}</text><text x={p + i * bw + bw / 2} y={h - p - bh - 6} textAnchor="middle" fontSize="11" fontWeight="600" fill="#475569">{d.value >= 1000 ? (d.value / 1000).toFixed(1) + 'k' : Math.round(d.value)}</text></g> })}</svg>
}
export function Donut({ parts, size = 160, center, sub }) {
  const total = parts.reduce((a, b) => a + b.value, 0) || 1, R = 56, C = 2 * Math.PI * R; let off = 0
  return <div className="donut"><svg viewBox="0 0 140 140" width={size} height={size} role="img" aria-label="Distribution"><circle cx="70" cy="70" r={R} fill="none" stroke="#eef0f7" strokeWidth="16" />
    {parts.map((p, i) => { const len = p.value / total * C, el = <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" strokeLinecap="butt" />; off += len; return el })}
    <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="700" fill="#0f172a">{center}</text><text x="70" y="86" textAnchor="middle" fontSize="10" fill="#94a3b8">{sub}</text></svg>
    <div className="legend">{parts.map(p => <div key={p.label}><i style={{ background: p.color }} />{p.label} <b>{p.value}</b></div>)}</div></div>
}
