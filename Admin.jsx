import { useState } from 'react'
import { DollarSign, Building2, TrendingUp, TrendingDown, AlertTriangle, Users, Search, ShieldAlert, RotateCcw } from 'lucide-react'
import { api, useApi } from '../api.jsx'
import { Card, KPI, Badge, BarChart, Donut, Empty, useToast, money, fmt, dt } from '../ui.jsx'
import { Head, Load } from './Tenant.jsx'
import { LedgerView } from './More.jsx'

export function Admin() {
  const o = useApi('/admin/overview'), t = useApi('/admin/tenants'), c = useApi('/admin/coupons'), toast = useToast(), [q, setQ] = useState(''), [cp, setCp] = useState({ code: '', pct: 10 })
  const setStatus = async (id, status) => { try { await api('/admin/tenants/' + id, { method: 'PATCH', body: { status } }); toast('Tenant updated'); t.reload(); o.reload() } catch (e) { toast(e.message, 'bad') } }
  const addCoupon = async e => { e.preventDefault(); try { await api('/admin/coupons', { method: 'POST', body: cp }); toast('Coupon created'); setCp({ code: '', pct: 10 }); c.reload() } catch (x) { toast(x.message, 'bad') } }
  return <><Head title="Platform overview" sub="Revenue, tenants and health across the whole platform" />
    <Load s={o}>{o.data && <><div className="grid g4"><KPI icon={DollarSign} label="Monthly recurring revenue" value={money(o.data.mrr)} grad="g-green" /><KPI icon={Building2} label="Active tenants" value={`${o.data.active} / ${o.data.total}`} grad="g-blue" /><KPI icon={TrendingUp} label="ARPU" value={money(o.data.arpu)} grad="g-violet" /><KPI icon={TrendingDown} label="Churn rate" value={o.data.churn + '%'} grad="g-pink" /><KPI icon={AlertTriangle} label="Failed payments" value={o.data.failed} grad="g-amber" /><KPI icon={Users} label="Total users" value={o.data.users} grad="g-main" /></div>
      <div className="grid g21"><Card><h2>Revenue collected, last 6 months</h2>{o.data.revenue.length ? <BarChart data={o.data.revenue.map(r => ({ label: r.m.slice(5), value: r.v }))} /> : <Empty>No paid invoices yet</Empty>}</Card><Card><h2>Tenants by plan</h2><Donut size={150} center={o.data.active} sub="active" parts={o.data.plans.map(p => ({ label: p.name, value: p.c, color: p.color }))} /></Card></div></>}</Load>
    <Card style={{ marginBottom: 16 }}><div className="row" style={{ marginBottom: 10 }}><h2 style={{ margin: 0 }}>Tenants</h2><div style={{ position: 'relative', width: 240 }}><Search size={15} style={{ position: 'absolute', left: 11, top: 12, color: '#94a3b8' }} /><input style={{ paddingLeft: 34 }} placeholder="Search tenants…" value={q} onChange={e => setQ(e.target.value)} /></div></div>
      <Load s={t}><div className="tbl"><table><thead><tr><th>Tenant</th><th>Owner</th><th>Plan</th><th>Users</th><th>Status</th><th className="r">MRR</th><th>Actions</th></tr></thead><tbody>
        {t.data?.filter(x => (x.name + x.owner).toLowerCase().includes(q.toLowerCase())).map(x => <tr key={x.id}><td><b>{x.name}</b><div className="muted sm">joined {dt(x.created_at)}</div></td><td className="muted">{x.owner}</td><td><Badge>{x.plan_id}</Badge></td><td>{x.users}</td>
          <td><Badge>{x.failed ? 'past due' : x.status}</Badge>{x.failed > 0 && x.status === 'active' && <></>}</td><td className="r"><b>{x.status === 'active' ? money(x.price) : '—'}</b></td>
          <td><select style={{ width: 130 }} value={x.status} onChange={e => setStatus(x.id, e.target.value)}><option value="active">Active</option><option value="suspended">Suspend</option><option value="cancelled">Cancel</option></select></td></tr>)}</tbody></table></div></Load></Card>
    <div className="grid g2"><Card><h2>Coupons</h2><Load s={c}>{c.data?.map(x => <div className="line" key={x.code}><b className="mono">{x.code}</b><span className="muted">{x.pct}% off · used {x.uses}×</span></div>)}</Load>
      <form onSubmit={addCoupon} className="gap" style={{ marginTop: 12, flexWrap: 'nowrap' }}><input placeholder="NEWCODE" value={cp.code} onChange={e => setCp({ ...cp, code: e.target.value })} required /><input type="number" min="1" max="100" style={{ width: 90 }} value={cp.pct} onChange={e => setCp({ ...cp, pct: e.target.value })} /><button className="btn pri">Add</button></form></Card>
      <Card><h2>Pricing configuration</h2><PlanTable /></Card></div></>
}
function PlanTable() {
  const s = useApi('/plans')
  return <Load s={s}><table><thead><tr><th>Plan</th><th>Price</th><th>Calls</th><th>Seats</th><th>Overage</th></tr></thead><tbody>{s.data?.map(p => <tr key={p.id}><td><Badge>{p.id}</Badge></td><td>{money(p.price)}</td><td>{fmt(p.api_limit)}</td><td>{p.seat_limit}</td><td>${p.api_rate}</td></tr>)}</tbody></table></Load>
}
export function AdminLedger() {
  const t = useApi('/admin/tenants'), toast = useToast(), [tid, setTid] = useState(''), [tick, setTick] = useState(0)
  const id = tid || t.data?.[0]?.id
  const go = async (path, msg, type) => { try { await api(`/admin/${path}/${id}`, { method: 'POST' }); toast(msg, type); setTick(tick + 1) } catch (e) { toast(e.message, 'bad') } }
  return <><Head title="Audit ledger" sub="Inspect any tenant’s hash chain and demonstrate tamper detection">
    <select style={{ width: 200 }} value={id || ''} onChange={e => setTid(e.target.value)}>{t.data?.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
    <button className="btn danger" onClick={() => go('tamper', 'Record altered without re-hashing', 'warn')}><ShieldAlert size={16} />Simulate tampering</button><button className="btn" onClick={() => go('restore', 'Original record restored')}><RotateCcw size={16} />Restore</button></Head>
    {id && <LedgerView key={id + '-' + tick} tenantId={id} />}</>
}
