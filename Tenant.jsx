import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Layers, DollarSign, Zap, Users, TrendingUp, AlertTriangle, Plus, Download, Printer, CreditCard, Tag, Wallet, HardDrive, Activity, Check } from 'lucide-react'
import { api, useApi, useAuth } from './api.jsx'
import { Card, KPI, Badge, Spinner, Meter, Modal, Field, AreaChart, Donut, Empty, useToast, fmt, money, dt, ago } from './ui.jsx'
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  getDoc
} from 'firebase/firestore'

import { db } from './firebase'

export const LABEL = { tenant_created: 'Workspace created', plan_changed: 'Plan changed', usage_aggregated: 'Usage aggregated', invoice_generated: 'Invoice generated', payment_succeeded: 'Payment received', payment_failed: 'Payment failed', seat_added: 'Team member added', seat_removed: 'Team member removed', tenant_status: 'Workspace status changed' }
export const Head = ({ title, sub, children }) => <div className="page-h row"><div><h1>{title}</h1><p>{sub}</p></div><div className="gap">{children}</div></div>
export const Load = ({ s, children }) => s.loading ? <Spinner /> : s.error ? <div className="alert bad">{s.error}</div> : children


export function Dashboard() {
  const { me } = useAuth()
  const toast = useToast()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadDashboard() {
    try {
      setLoading(true)
      setError('')

      const tenantId = me?.tenant?.id

      if (!tenantId) {
        throw new Error('Workspace not found. Please log in again.')
      }

      // Get workspace
      const tenantSnap = await getDoc(doc(db, 'tenants', tenantId))

      if (!tenantSnap.exists()) {
        throw new Error('Workspace does not exist in Firebase.')
      }

      const tenant = tenantSnap.data()

      // Get subscription plan
      const planSnap = await getDoc(doc(db, 'plans', tenant.plan_id))

      if (!planSnap.exists()) {
        throw new Error('Subscription plan not found in Firestore.')
      }

      const plan = planSnap.data()

      // Get usage events
      const usageQuery = query(
        collection(db, 'usage_events'),
        where('tenantId', '==', tenantId)
      )

      const usageSnap = await getDocs(usageQuery)

      const events = usageSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      }))

      // Current billing period
      const periodStart = tenant.period_start?.toDate
        ? tenant.period_start.toDate()
        : new Date(new Date().getFullYear(), new Date().getMonth(), 1)

      const currentEvents = events.filter(e => {
        const date = e.createdAt?.toDate?.()
        return date && date >= periodStart
      })

      const apiUsage = currentEvents
        .filter(e => e.resource === 'api')
        .reduce((sum, e) => sum + Number(e.quantity || 0), 0)

      const storageUsage = currentEvents
        .filter(e => e.resource === 'storage')
        .reduce((sum, e) => sum + Number(e.quantity || 0), 0)

      // Count team members
      const usersQuery = query(
        collection(db, 'users'),
        where('tenantId', '==', tenantId)
      )

      const usersSnap = await getDocs(usersQuery)

      // Get invoices
      const invoiceQuery = query(
        collection(db, 'invoices'),
        where('tenantId', '==', tenantId)
      )

      const invoiceSnap = await getDocs(invoiceQuery)

      const invoices = invoiceSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      }))

      const unpaid = invoices.filter(
        i => !['paid', 'cancelled'].includes(i.status)
      ).length

      // Last 14 days chart
      const daily = Array.from({ length: 14 }, (_, i) => {
        const date = new Date()
        date.setDate(date.getDate() - (13 - i))

        const total = events
          .filter(e => {
            const eventDate = e.createdAt?.toDate?.()
            return e.resource === 'api' &&
              eventDate &&
              eventDate.toDateString() === date.toDateString()
          })
          .reduce((sum, e) => sum + Number(e.quantity || 0), 0)

        return {
          date: date.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short'
          }),
          value: total
        }
      })

      const activity = events
        .sort((a, b) =>
          (b.createdAt?.toMillis?.() || 0) -
          (a.createdAt?.toMillis?.() || 0)
        )
        .slice(0, 5)
        .map(e => ({
          type: e.type || 'usage_aggregated',
          ts: e.createdAt?.toDate?.() || new Date()
        }))

      const seats = usersSnap.size

      const basePrice = Number(plan.price || 0)
      const estimated = basePrice +
        Math.max(0, apiUsage - Number(plan.api_limit || 0)) *
        Number(plan.api_rate || 0)

      setData({
        plan,
        usage: {
          api: apiUsage,
          storage: storageUsage,
          seats
        },
        estimate: estimated * 1.18,
        daily,
        activity,
        unpaid
      })

    } catch (e) {
      console.error('Dashboard Firebase error:', e)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (me?.tenant?.id) {
      loadDashboard()
    }
  }, [me?.tenant?.id])

  const sim = () => {
    toast('Usage simulation requires a Firebase Cloud Function.', 'bad')
  }

  const h = new Date().getHours()
  const hi = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'

  if (loading) return <Spinner />

  if (error) {
    return <div className="alert bad">{error}</div>
  }

  if (!data) return <Empty>No dashboard data available.</Empty>

  const { plan, usage, estimate, daily, activity, unpaid } = data

  const pa = usage.api / Math.max(1, Number(plan.api_limit || 1))
  const ps = usage.storage / Math.max(1, Number(plan.storage_limit || 1))

  return (
    <>
      <Head
        title={`${hi}, ${me.user.name.split(' ')[0]}`}
        sub={`Here’s how ${me.tenant.name} is doing this billing period.`}
      >
        <button className="btn pri" onClick={sim}>
          <Zap size={16} />Simulate 5,000 API calls
        </button>
      </Head>

      {pa >= 0.8 && (
        <div className={'alert ' + (pa >= 1 ? 'bad' : 'warn')}>
          <AlertTriangle size={18} />
          API usage is at {Math.round(pa * 100)}% of your {plan.name} plan limit.
          <Link to="/app/plans"><b>Compare plans</b></Link>
        </div>
      )}

      {ps >= 0.8 && (
        <div className="alert warn">
          <AlertTriangle size={18} />
          Storage is at {Math.round(ps * 100)}% of your plan limit.
        </div>
      )}

      {unpaid > 0 && (
        <div className="alert bad">
          <AlertTriangle size={18} />
          You have {unpaid} unpaid invoices.
          <Link to="/app/invoices"><b>Review invoices</b></Link>
        </div>
      )}

      <div className="grid g4">
        <KPI icon={Layers} label="Current plan" value={plan.name}
          grad="g-violet" sub={`${money(plan.price)} / month`} />

        <KPI icon={DollarSign} label="Estimated next invoice"
          value={money(estimate)} grad="g-green" sub="incl. 18% GST" />

        <KPI icon={TrendingUp} label="API calls this period"
          value={fmt(usage.api)} grad="g-blue"
          sub={`of ${fmt(plan.api_limit)}`} />

        <KPI icon={Users} label="Team seats"
          value={`${usage.seats} / ${plan.seat_limit}`}
          grad="g-amber" sub="incl. pending invites" />
      </div>

      <div className="grid g21">
        <Card>
          <h2>API calls, last 14 days</h2>
          <AreaChart data={daily} id="dash" />
        </Card>

        <Card>
          <h2>Plan usage</h2>
          <Donut
            size={150}
            center={Math.min(100, Math.round(pa * 100)) + '%'}
            sub="API limit"
            parts={[
              {
                label: 'Used',
                value: Math.min(usage.api, plan.api_limit),
                color: pa >= 1 ? '#ef4444' : pa >= .8 ? '#f59e0b' : '#7c3aed'
              },
              {
                label: 'Remaining',
                value: Math.max(0, plan.api_limit - usage.api),
                color: '#e5e7eb'
              }
            ]}
          />
        </Card>
      </div>

      <div className="grid g2">
        <Card>
          <h2>Quick actions</h2>
          <div className="gap">
            <Link className="btn" to="/app/billing">
              <CreditCard size={16} />Review billing
            </Link>
            <Link className="btn" to="/app/team">
              <Users size={16} />Invite teammate
            </Link>
            <Link className="btn" to="/app/developers">
              <Plus size={16} />Create API key
            </Link>
          </div>
        </Card>

        <Card>
          <h2>Recent activity</h2>
          {activity.length ? activity.map((a, i) => (
            <div className="line" key={i}>
              <span>
                <Activity size={14} className="muted"
                  style={{ verticalAlign: -2, marginRight: 7 }} />
                {LABEL[a.type] || a.type}
              </span>
              <span className="muted sm">{ago(a.ts)}</span>
            </div>
          )) : <Empty>No activity yet</Empty>}
        </Card>
      </div>
    </>
  )
}

export function Usage() {
  const { me } = useAuth()
  const toast = useToast()
  const [res, setRes] = useState('api')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadUsage() {
    try {
      setLoading(true)
      setError('')

      const tenantId = me?.tenant?.id
      if (!tenantId) throw new Error('Workspace not found.')

      const tenantRef = doc(db, 'tenants', tenantId)
      const tenantSnap = await getDoc(tenantRef)

      if (!tenantSnap.exists()) throw new Error('Workspace not found.')

      const tenant = tenantSnap.data()

      const planRef = doc(db, 'plans', tenant.plan_id)
      const planSnap = await getDoc(planRef)

      if (!planSnap.exists()) throw new Error('Plan not found in Firebase.')

      const usageQuery = query(
        collection(db, 'usage_events'),
        where('tenantId', '==', tenantId)
      )

      const usageSnap = await getDocs(usageQuery)

      const events = usageSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      }))

      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth(), 1)

      const currentEvents = events.filter(e => {
        const date = e.createdAt?.toDate?.()
        return date && date >= start
      })

      const apiTotal = currentEvents
        .filter(e => e.resource === 'api')
        .reduce((sum, e) => sum + Number(e.quantity || 0), 0)

      const storageTotal = currentEvents
        .filter(e => e.resource === 'storage')
        .reduce((sum, e) => sum + Number(e.quantity || 0), 0)

      const plan = planSnap.data()

      const daily = resource => {
        return Array.from({ length: 30 }, (_, i) => {
          const date = new Date()
          date.setDate(date.getDate() - (29 - i))
          const key = date.toDateString()

          const total = events
            .filter(e =>
              e.resource === resource &&
              e.createdAt?.toDate?.()?.toDateString() === key
            )
            .reduce((sum, e) => sum + Number(e.quantity || 0), 0)

          return { date: key, value: total }
        })
      }

      const memberQuery = query(
        collection(db, 'users'),
        where('tenantId', '==', tenantId)
      )

      const memberSnap = await getDocs(memberQuery)

      setData({
        plan: {
          ...plan,
          id: tenant.plan_id
        },
        usage: {
          api: apiTotal,
          storage: storageTotal,
          seats: memberSnap.size
        },
        api: daily('api'),
        storage: daily('storage'),
        events: [...currentEvents]
          .sort((a, b) =>
            b.createdAt.toMillis() - a.createdAt.toMillis()
          )
          .map(e => ({
            ...e,
            created_at: e.createdAt.toDate()
          }))
      })

    } catch (e) {
      console.error('Usage loading error:', e)
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (me?.tenant?.id) loadUsage()
  }, [me?.tenant?.id])

  async function sim(resource, quantity) {
    toast('Usage recording requires a Firebase Cloud Function.', 'bad')
  }

  return (
    <>
      <Head title="Usage tracking" sub="Metered consumption for the current billing period">
        <button className="btn" onClick={() => sim('api', 5000)}>
          <Zap size={16} />+5,000 API calls
        </button>
        <button className="btn" onClick={() => sim('storage', 2)}>
          <HardDrive size={16} />+2 GB storage
        </button>
      </Head>

      {loading ? <Spinner /> : error ? (
        <div className="alert bad">{error}</div>
      ) : data && (
        <>
          <div className="grid g3">
            <Meter icon={TrendingUp} label="API calls"
              value={data.usage.api} max={data.plan.api_limit} />
            <Meter icon={HardDrive} label="Storage"
              value={data.usage.storage} max={data.plan.storage_limit} unit=" GB" />
            <Meter icon={Users} label="Seats"
              value={data.usage.seats} max={data.plan.seat_limit} />
          </div>

          <Card style={{ marginBottom: 16 }}>
            <div className="row">
              <h2>Daily usage, last 30 days</h2>
              <div className="tabs" style={{ width: 220, margin: 0 }}>
                <button className={res === 'api' ? 'on' : ''}
                  onClick={() => setRes('api')}>API calls</button>
                <button className={res === 'storage' ? 'on' : ''}
                  onClick={() => setRes('storage')}>Storage</button>
              </div>
            </div>
            <AreaChart data={data[res]} color={res === 'api' ? '#7c3aed' : '#0ea5e9'} id={res} />
          </Card>

          <Card>
            <h2>Recent usage events</h2>
            <div className="tbl">
              <table>
                <thead>
                  <tr><th>When</th><th>Resource</th><th>Source</th><th className="r">Quantity</th></tr>
                </thead>
                <tbody>
                  {data.events.map((e, i) => (
                    <tr key={i}>
                      <td>{ago(e.created_at)}</td>
                      <td><Badge tone={e.resource === 'api' ? 'pro' : 'info'}>
                        {e.resource === 'api' ? 'API calls' : 'Storage'}
                      </Badge></td>
                      <td className="muted">{e.source}</td>
                      <td className="r"><b>{fmt(e.quantity)}</b>{e.resource === 'storage' && ' GB'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.events.length && <Empty>No usage events yet</Empty>}
            </div>
          </Card>
        </>
      )}
    </>
  )
}


export function CardForm({ onSubmit, busy, label, save }) {
  const [c, setC] = useState({ number: '', exp: '', cvc: '', name: '', save: !!save })
  return <form onSubmit={e => { e.preventDefault(); onSubmit(c) }}>
    <Field label="Card number" hint="Test cards: 4242 4242 4242 4242 (succeeds) · 4000 0000 0000 0002 (declined)"><input value={c.number} onChange={e => setC({ ...c, number: e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim() })} placeholder="4242 4242 4242 4242" inputMode="numeric" required /></Field>
    <div className="gap" style={{ alignItems: 'flex-start' }}><div style={{ flex: 1 }}><Field label="Expiry"><input value={c.exp} onChange={e => setC({ ...c, exp: e.target.value })} placeholder="12/29" required /></Field></div><div style={{ flex: 1 }}><Field label="CVC"><input value={c.cvc} onChange={e => setC({ ...c, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="123" required /></Field></div></div>
    <Field label="Name on card"><input value={c.name} onChange={e => setC({ ...c, name: e.target.value })} placeholder="Atharva Jha" required /></Field>
    {save !== undefined && <label className="gap sm" style={{ marginBottom: 14 }}><input type="checkbox" style={{ width: 'auto' }} checked={c.save} onChange={e => setC({ ...c, save: e.target.checked })} />Save this card for future payments</label>}
    <button className="btn pri block" disabled={busy}>{busy ? 'Processing…' : label}</button></form>
}


export function Billing() {
  const { me } = useAuth()
  const toast = useToast()
  const nav = useNavigate()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [modal, setModal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')

  async function loadBilling() {
    try {
      setLoading(true)

      const tenantId = me?.tenant?.id
      if (!tenantId) return

      const tenantSnap = await getDoc(doc(db, 'tenants', tenantId))

      if (!tenantSnap.exists()) {
        throw new Error('Tenant not found')
      }

      const tenant = tenantSnap.data()

      const planSnap = await getDoc(doc(db, 'plans', tenant.plan_id))

      if (!planSnap.exists()) {
        throw new Error('Plan not found in Firebase')
      }

      const p = planSnap.data()

      setData({
        plan: { id: planSnap.id, ...p },
        periodStart: tenant.periodStart || tenant.createdAt,
        credit: tenant.credit || 0,
        card: tenant.card || null,
        lines: [
          { label: 'Monthly subscription', amount: p.price || 0 }
        ],
        taxable: p.price || 0,
        tax: (p.price || 0) * 0.18,
        total: (p.price || 0) * 1.18,
        coupon: tenant.coupon || null
      })

      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadBilling()
  }, [me?.tenant?.id])

  const s = {
    data,
    loading,
    error,
    reload: loadBilling
  }

  const act = async (fn, msg) => {
    setBusy(true)
    try {
      await fn()
      toast(msg)
      await loadBilling()
    } catch (e) {
      toast(e.message, 'bad')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Head title="Billing" sub="Plan, payment method and your upcoming invoice" />

    <Load s={s}>
      {s.data && (() => {
        const d = s.data
        const p = d.plan

        return <>
          <div className="grid g21">
            <Card className="hero-card">
              <div className="muted sm" style={{ color: '#e0e7ff' }}>
                Current plan
              </div>

              <div style={{ fontSize: 30, fontWeight: 800, margin: '4px 0' }}>
                {p.name} <span style={{ fontSize: 16, fontWeight: 500 }}>· {money(p.price)}/mo</span>
              </div>

              <div style={{ color: '#e0e7ff', marginBottom: 14 }}>
                Billing period started {dt(d.periodStart)}
              </div>

              <button className="btn" style={{ background: '#fff', color: '#4f46e5' }}
                onClick={() => nav('/app/plans')}>
                Change plan
              </button>
            </Card>

            <div className="ccard">
              <div className="row">
                <b>{d.card ? d.card.brand : 'No card'}</b>
                <CreditCard />
              </div>

              <div className="num mono">
                {d.card ? `•••• •••• •••• ${d.card.last4}` : '•••• •••• •••• ••••'}
              </div>

              <div className="row">
                <span className="sm" style={{ opacity: .8 }}>Payment method</span>
                <button className="btn sm"
                  style={{ background: 'rgba(255,255,255,.2)', color: '#fff', border: 0 }}
                  onClick={() => setModal(true)}>
                  {d.card ? 'Update' : 'Add card'}
                </button>
              </div>
            </div>
          </div>

          <div className="grid g21">
            <Card>
              <div className="row">
                <h2>Upcoming invoice</h2>
                <Badge tone="warn">Estimate</Badge>
              </div>

              {d.lines.map((l, i) => (
                <div key={i} className="line">
                  <span className="muted">{l.label}</span>
                  <b>{money(l.amount)}</b>
                </div>
              ))}

              <div className="line" style={{ borderTop: '1px solid var(--line)', marginTop: 6 }}>
                <span className="muted">Subtotal after discounts</span>
                <span>{money(d.taxable)}</span>
              </div>

              <div className="line">
                <span className="muted">GST (18%)</span>
                <span>{money(d.tax)}</span>
              </div>

              <div className="line total">
                <span>Total due</span>
                <span>{money(d.total)}</span>
              </div>

              <button className="btn pri" style={{ marginTop: 14 }}
                disabled={true}>
                Invoice generation will be enabled after Cloud Function setup
              </button>
            </Card>

            <Card>
              <h2><Tag size={15} style={{ verticalAlign: -2 }} /> Coupon</h2>

              <div className="gap" style={{ flexWrap: 'nowrap' }}>
                <input value={code} onChange={e => setCode(e.target.value)}
                  placeholder="Try WELCOME10" />
                <button className="btn" disabled={true}>
                  Apply
                </button>
              </div>

              <p className="muted sm">
                Coupon application will be enabled after Cloud Function setup.
              </p>

              <h2 style={{ marginTop: 20 }}>
                <Wallet size={15} style={{ verticalAlign: -2 }} /> Account credit
              </h2>

              <div className="kpi-v">{money(d.credit)}</div>

              <p className="muted sm">
                Credit from plan downgrades is applied to your next invoice.
              </p>
            </Card>
          </div>

          {modal && (
            <Modal title={d.card ? 'Update payment method' : 'Add payment method'}
              onClose={() => setModal(false)}>
              <p>Payment provider integration is required to securely save a payment method.</p>
              <button className="btn" onClick={() => setModal(false)}>Close</button>
            </Modal>
          )}
        </>
      })()}
    </Load>
  </>
}


function download(i, org) {
  const rows = i.lines.map(l => `<tr><td>${l.label}</td><td style="text-align:right">${money(l.amount)}</td></tr>`).join('')
  const html = `<!doctype html><title>${i.number}</title><body style="font-family:system-ui;max-width:640px;margin:40px auto;color:#0f172a"><h1 style="color:#7c3aed">BillMeter</h1><h2>Invoice ${i.number}</h2><p>${org}<br>Issued ${dt(i.created_at)} · Due ${dt(i.due_at)} · Status: <b>${i.status}</b></p><table width="100%" cellpadding="8" style="border-collapse:collapse">${rows}<tr><td>Subtotal</td><td align="right">${money(i.subtotal)}</td></tr><tr><td>GST (18%)</td><td align="right">${money(i.tax)}</td></tr><tr style="font-weight:700;font-size:18px;border-top:2px solid #0f172a"><td>Total</td><td align="right">${money(i.total)}</td></tr></table></body>`
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `${i.number}.html`; a.click()
}
export function Invoices() {
  const s = useApi('/invoices'), { me } = useAuth(), toast = useToast(), [sel, setSel] = useState(null), [detail, setDetail] = useState(null), [pay, setPay] = useState(false), [busy, setBusy] = useState(false)
  const open = async id => { setSel(id); setDetail(null); setPay(false); setDetail(await api('/invoices/' + id)) }
  const doPay = async body => { setBusy(true); try { await api(`/invoices/${sel}/pay`, { method: 'POST', body }); toast('Payment successful'); setPay(false); s.reload(); setDetail(await api('/invoices/' + sel)) } catch (e) { toast(e.message, 'bad'); s.reload() } finally { setBusy(false) } }
  return <><Head title="Invoices" sub="Your complete billing history" />
    <Load s={s}><Card><div className="tbl"><table><thead><tr><th>Invoice</th><th>Issued</th><th>Due</th><th>Status</th><th className="r">Total</th></tr></thead><tbody>
      {s.data?.map(i => <tr key={i.id} onClick={() => open(i.id)} style={{ cursor: 'pointer' }}><td><b>{i.number}</b></td><td>{dt(i.created_at)}</td><td>{dt(i.due_at)}</td><td><Badge>{i.status}</Badge></td><td className="r"><b>{money(i.total)}</b></td></tr>)}</tbody></table>{!s.data?.length && <Empty>No invoices yet. Close a billing period to generate one.</Empty>}</div></Card></Load>
    {sel && <Modal wide title={detail ? `Invoice ${detail.number}` : 'Invoice'} onClose={() => setSel(null)}>{!detail ? <Spinner /> : <>
      <div className="row" style={{ marginBottom: 12 }}><Badge>{detail.status}</Badge><span className="muted sm">Issued {dt(detail.created_at)} · Due {dt(detail.due_at)}</span></div>
      {detail.lines.map((l, i) => <div key={i} className="line"><span className="muted">{l.label}</span><b>{money(l.amount)}</b></div>)}
      <div className="line" style={{ borderTop: '1px solid var(--line)' }}><span className="muted">Subtotal</span><span>{money(detail.subtotal)}</span></div><div className="line"><span className="muted">GST (18%)</span><span>{money(detail.tax)}</span></div><div className="line total"><span>Total</span><span>{money(detail.total)}</span></div>
      {detail.payments.length > 0 && <><h2 style={{ marginTop: 16 }}>Payment attempts</h2>{detail.payments.map((p, i) => <div key={i} className="line"><span>Card •••• {p.last4}</span><span><Badge>{p.status}</Badge> <span className="muted sm">{ago(p.created_at)}</span></span></div>)}</>}
      <div className="gap no-print" style={{ marginTop: 16 }}><button className="btn" onClick={() => download(detail, me.tenant.name)}><Download size={16} />Download</button><button className="btn" onClick={() => window.print()}><Printer size={16} />Print</button>
        {detail.status !== 'paid' && <>{me.tenant.card_last4 && <button className="btn pri" disabled={busy} onClick={() => doPay({})}>Pay with •••• {me.tenant.card_last4}</button>}<button className="btn" onClick={() => setPay(!pay)}>Use another card</button></>}</div>
      {pay && <div style={{ marginTop: 16 }}><CardForm label={`Pay ${money(detail.total)}`} busy={busy} save={false} onSubmit={doPay} /></div>}</>}</Modal>}</>
}

export function Plans() {
  const s = useApi('/plans'), { me, load } = useAuth(), toast = useToast(), nav = useNavigate(), [pick, setPick] = useState(null), [pr, setPr] = useState(null), [err, setErr] = useState('')
  const choose = async p => { setPick(p); setPr(null); setErr(''); try { setPr(await api('/billing/plan', { method: 'POST', body: { planId: p.id, preview: true } })) } catch (e) { setErr(e.message) } }
  const confirm = async () => { try { await api('/billing/plan', { method: 'POST', body: { planId: pick.id } }); await load(); toast(`Switched to ${pick.name}`); nav('/app/billing') } catch (e) { setErr(e.message) } }
  return <><Head title="Plans" sub="Upgrade or downgrade at any time — changes are prorated" />
    <Load s={s}><div className="grid g3" style={{ marginTop: 14 }}>{s.data?.map(p => { const cur = p.id === me.tenant.plan_id; return <Card key={p.id} className={'plan-card ' + (cur ? 'cur' : '')}>{p.id === 'growth' && <span className="pop">Most popular</span>}<div className="pbar" style={{ background: p.color }} /><h2 style={{ fontSize: 19 }}>{p.name}</h2><div className="price">{money(p.price).replace('.00', '')}<span className="muted sm">/mo</span></div>
      <ul><li>{fmt(p.api_limit)} API calls / month</li><li>{p.seat_limit} team seats</li><li>{p.storage_limit} GB storage</li><li>${p.api_rate} per extra call</li><li>Volume discount on high overage</li></ul>
      <button className={'btn block ' + (cur ? '' : 'pri')} disabled={cur} onClick={() => choose(p)}>{cur ? 'Current plan' : `Switch to ${p.name}`}</button></Card> })}</div></Load>
    {pick && <Modal title={`Switch to ${pick.name}`} onClose={() => setPick(null)}>{err ? <div className="alert bad">{err}</div> : !pr ? <Spinner /> : <>
      <p className="muted">{pr.from.name} → <b>{pr.to.name}</b> · {Math.round(pr.remaining * 100)}% of this billing period remains.</p>
      <div className="alert pro" style={{ margin: '14px 0' }}>{pr.diff > 0 ? <>An immediate prorated invoice of <b>{money(pr.diff)}</b> + GST will be created.</> : pr.diff < 0 ? <><b>{money(-pr.diff)}</b> will be added as account credit for your next invoice.</> : 'No proration charge.'}</div></>}
      <div className="gap"><button className="btn" onClick={() => setPick(null)}>Cancel</button>{pr && <button className="btn pri" onClick={confirm}>Confirm change</button>}</div></Modal>}</>
}
