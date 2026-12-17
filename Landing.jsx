import { Link } from 'react-router-dom'
import { Building2, Gauge, Receipt, Link2, ShieldCheck, TrendingUp, ArrowRight, Sparkles } from 'lucide-react'
import { useApi } from '../api.jsx'
import { HeroArt, Logo } from '../art.jsx'
import { Card, fmt } from '../ui.jsx'
const FEATURES = [
  [Building2, 'g-blue', 'True multi-tenancy', 'Every workspace is isolated by tenant ID on every query. One customer can never read another customer’s usage, invoices or team.'],
  [Gauge, 'g-green', 'Real-time metering API', 'Send usage events with a secret API key. Idempotency keys stop double counting, and limit alerts fire at 80% and 100%.'],
  [Receipt, 'g-amber', 'Smart billing engine', 'Base fee, tiered overage pricing, coupons, account credit, proration on plan changes and 18% GST — calculated automatically.'],
  [Link2, 'g-pink', 'Tamper-evident ledger', 'Each billing event is SHA-256 hash-chained to the one before it. Change one record and the whole chain visibly breaks.'],
  [ShieldCheck, 'g-violet', 'Serious authentication', 'bcrypt password hashing, httpOnly JWT sessions, TOTP two-factor codes, role-based access and brute-force throttling.'],
  [TrendingUp, 'g-main', 'Platform analytics', 'Platform owners see MRR, ARPU, churn, revenue history and every tenant’s health, with suspend and coupon controls.'],
]
export default function Landing() {
  const { data: plans } = useApi('/plans')
  return <div className="land">
    <header className="nav"><Logo light /><nav><a href="#features">Features</a><a href="#how">How it works</a><a href="#pricing">Pricing</a></nav><div className="gap"><Link to="/login" className="btn ghost sm">Sign in</Link><Link to="/register" className="btn sm" style={{ background: '#fff', color: '#4f46e5' }}>Get started</Link></div></header>
    <section className="hero"><div><span className="pill"><Sparkles size={14} />Usage-based billing for SaaS</span>
      <h1>Bill for what your customers <span>actually use</span></h1>
      <p>BillMeter meters every API call and gigabyte, turns usage into accurate invoices, and keeps a tamper-proof audit trail — for many tenants on one platform.</p>
      <div className="gap"><Link to="/register" className="btn pri lg">Start free <ArrowRight size={18} /></Link><Link to="/login" className="btn ghost lg">Try the live demo</Link></div></div>
      <HeroArt /></section>
    <section className="section" id="features"><h2>Everything a billing platform needs</h2><p className="lead">Built as a complete system: authentication, metering, billing, payments, auditing and administration.</p>
      <div className="feat">{FEATURES.map(([I, g, t, d]) => <Card key={t}><div className="ic" style={{ background: `var(--${g})` }}><I size={24} /></div><h3>{t}</h3><p>{d}</p></Card>)}</div></section>
    <section className="section alt" id="how"><h2>How it works</h2><p className="lead">From the first API call to a verified invoice.</p>
      <div className="steps">{[['Meter', 'Your app posts usage events to the metering API with a secret key.'], ['Bill', 'At period close, usage becomes an invoice with overage, discounts and tax.'], ['Verify', 'Every event is hash-chained so any customer can verify their bill was never altered.']].map(([t, d], i) => <div className="step" key={t}><div className="n">{i + 1}</div><h3>{t}</h3><p className="muted">{d}</p></div>)}</div></section>
    <section className="section" id="pricing"><h2>Simple, usage-aware pricing</h2><p className="lead">Pick a plan. Pay overage only when you go beyond it.</p>
      <div className="feat" style={{ maxWidth: 1000, margin: 'auto' }}>{(plans || []).map(p => <Card key={p.id} className="plan-card">{p.id === 'growth' && <span className="pop">Most popular</span>}<div className="pbar" style={{ background: p.color }} /><h3>{p.name}</h3><div className="price">${fmt(p.price)}<span className="muted sm">/mo</span></div>
        <ul><li>{fmt(p.api_limit)} API calls</li><li>{p.seat_limit} team seats</li><li>{p.storage_limit} GB storage</li><li>Overage ${p.api_rate}/call</li></ul><Link to="/register" className={'btn block ' + (p.id === 'growth' ? 'pri' : '')}>Get started</Link></Card>)}</div></section>
    <div className="cta"><h2>Ready to see it in action?</h2><p>Create a workspace in under a minute, or explore the demo accounts.</p><div className="gap" style={{ justifyContent: 'center' }}><Link to="/register" className="btn lg" style={{ background: '#fff', color: '#4f46e5' }}>Create your workspace</Link><Link to="/login" className="btn ghost lg">Sign in</Link></div></div>
    <footer className="foot"><Logo /><span>MSc IT project — multi-tenant SaaS billing and usage tracker</span></footer></div>
}
