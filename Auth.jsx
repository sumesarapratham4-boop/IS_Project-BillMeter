import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, Zap, ShieldCheck } from 'lucide-react'
import { api, useApi, useAuth } from '../api.jsx'
import { AuthArt, Logo } from '../art.jsx'
import { Field, Spinner } from '../ui.jsx'

function Layout({ mode, title, sub, children }) {
  return <div className="auth"><div className="auth-art"><Link to="/"><Logo light /></Link><div><AuthArt mode={mode} /><h2>Billing you can verify, usage you can trust.</h2><p>Multi-tenant metering, invoicing and a tamper-evident audit ledger in one place.</p></div><span className="gap sm" style={{ color: '#c7d2fe' }}><ShieldCheck size={15} />bcrypt · JWT · two-factor · role-based access</span></div>
    <div className="auth-form"><div className="auth-box"><div className="no-print" style={{ marginBottom: 26 }}><Link to="/"><Logo /></Link></div><h1>{title}</h1><p>{sub}</p>{children}</div></div></div>
}
const Alert = ({ children }) => children ? <div className="alert bad">{children}</div> : null
function Password({ value, onChange, label = 'Password', placeholder, autoComplete }) {
  const [show, setShow] = useState(false)
  return <Field label={label}><div className="pw"><input type={show ? 'text' : 'password'} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} required /><button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label="Toggle password visibility">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></Field>
}
const strength = p => [p.length >= 8, /[A-Z]/.test(p), /[a-z]/.test(p) && /\d/.test(p), p.length >= 12 || /[^A-Za-z0-9]/.test(p)].filter(Boolean).length
const Strength = ({ p }) => { const s = strength(p), c = ['#ef4444', '#f59e0b', '#eab308', '#10b981', '#10b981'][s]; return p ? <><div className="strength">{[0, 1, 2, 3].map(i => <i key={i} style={{ background: i < s ? c : undefined }} />)}</div><small className="muted">{['Very weak', 'Weak', 'Fair', 'Good', 'Strong'][s]} — use 8+ characters with upper, lower and a number</small></> : null }

export function Login() {
  const { me, setMe } = useAuth(), nav = useNavigate()
  const [f, setF] = useState({ email: '', password: '', code: '' }), [need2, setNeed2] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (me) return <Navigate to={me.user.role === 'superadmin' ? '/admin' : '/app/dashboard'} replace />
  async function submit(e, creds) {
    e?.preventDefault(); setBusy(true); setErr('')
    try { const d = await api('/auth/login', { method: 'POST', body: creds || f }); if (d.needs2fa) setNeed2(true); else { setMe(d); nav(d.user.role === 'superadmin' ? '/admin' : '/app/dashboard') } }
    catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  const demo = (email, password) => { const c = { email, password, code: '' }; setF(c); submit(null, c) }
  return <Layout mode="login" title="Welcome back" sub="Sign in to your BillMeter workspace.">
    <form onSubmit={submit}><Alert>{err}</Alert>
      {!need2 ? <>
        <Field label="Work email"><input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} placeholder="you@company.com" autoComplete="email" required /></Field>
        <Password value={f.password} onChange={e => setF({ ...f, password: e.target.value })} placeholder="Your password" autoComplete="current-password" />
        <div className="row" style={{ margin: '-4px 0 16px' }}><span /><Link to="/forgot" className="sm">Forgot password?</Link></div></>
        : <Field label="Authentication code" hint="Open your authenticator app and enter the 6-digit code."><input value={f.code} onChange={e => setF({ ...f, code: e.target.value })} placeholder="123456" inputMode="numeric" maxLength={6} autoFocus required /></Field>}
      <button className="btn pri block lg" disabled={busy}>{busy ? 'Signing in…' : need2 ? 'Verify and sign in' : 'Sign in'} <ArrowRight size={18} /></button></form>
    <p className="muted" style={{ textAlign: 'center', marginTop: 16 }}>New to BillMeter? <Link to="/register"><b>Create a workspace</b></Link></p>
    <div className="demo"><b><Zap size={12} style={{ verticalAlign: -1 }} /> QUICK DEMO ACCESS</b><div className="gap" style={{ marginTop: 8 }}>
      <button type="button" className="btn sm" onClick={() => demo('demo@acme.com', 'Demo@1234')}>Tenant owner (Acme)</button><button type="button" className="btn sm" onClick={() => demo('admin@billmeter.io', 'Admin@1234')}>Platform admin</button></div>
      <div className="sm muted" style={{ marginTop: 8 }}>demo@acme.com / Demo@1234 &nbsp;·&nbsp; admin@billmeter.io / Admin@1234</div></div>
  </Layout>
}
export function Register() {
  const { me, setMe } = useAuth(), nav = useNavigate()
  const [f, setF] = useState({ orgName: '', name: '', email: '', password: '', confirm: '' }), [agree, setAgree] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (me) return <Navigate to="/app/dashboard" replace />
  const set = k => e => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault(); setErr('')
    if (f.password !== f.confirm) return setErr('Passwords do not match')
    setBusy(true)
    try { setMe(await api('/auth/register', { method: 'POST', body: f })); nav('/app/dashboard') } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return <Layout mode="register" title="Create your workspace" sub="Start on the Starter plan. Upgrade any time.">
    <form onSubmit={submit}><Alert>{err}</Alert>
      <Field label="Organization name"><input value={f.orgName} onChange={set('orgName')} placeholder="Acme Corp" required /></Field>
      <Field label="Your full name"><input value={f.name} onChange={set('name')} placeholder="Atharva Jha" autoComplete="name" required /></Field>
      <Field label="Work email"><input type="email" value={f.email} onChange={set('email')} placeholder="you@company.com" autoComplete="email" required /></Field>
      <Password value={f.password} onChange={set('password')} placeholder="Create a strong password" autoComplete="new-password" /><div style={{ margin: '-8px 0 14px' }}><Strength p={f.password} /></div>
      <Password label="Confirm password" value={f.confirm} onChange={set('confirm')} placeholder="Repeat your password" autoComplete="new-password" />
      <label className="gap sm" style={{ margin: '4px 0 16px', alignItems: 'flex-start' }}><input type="checkbox" style={{ width: 'auto', marginTop: 3 }} checked={agree} onChange={e => setAgree(e.target.checked)} />I agree to the Terms of Service and Privacy Policy</label>
      <button className="btn pri block lg" disabled={busy || !agree}>{busy ? 'Creating…' : 'Create workspace'} <ArrowRight size={18} /></button></form>
    <p className="muted" style={{ textAlign: 'center', marginTop: 16 }}>Already have an account? <Link to="/login"><b>Sign in</b></Link></p></Layout>
}
export function Forgot() {
  const [email, setEmail] = useState(''), [out, setOut] = useState(null), [err, setErr] = useState('')
  return <Layout mode="login" title="Reset your password" sub="Enter your email and we’ll generate a reset link.">
    {out ? <div className="alert ok" style={{ display: 'block' }}>If that account exists, a reset link has been created.{out.demoLink && <div style={{ marginTop: 8 }}><b>Demo mode</b> (no email server): <Link to={out.demoLink}>open your reset link</Link></div>}</div>
      : <form onSubmit={async e => { e.preventDefault(); try { setOut(await api('/auth/forgot', { method: 'POST', body: { email } })) } catch (x) { setErr(x.message) } }}><Alert>{err}</Alert>
        <Field label="Email"><input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></Field><button className="btn pri block lg">Send reset link</button></form>}
    <p className="muted" style={{ textAlign: 'center', marginTop: 16 }}><Link to="/login">Back to sign in</Link></p></Layout>
}
export function Reset() {
  const [q] = useSearchParams(), nav = useNavigate(), [p, setP] = useState(''), [err, setErr] = useState('')
  return <Layout mode="login" title="Choose a new password" sub="Pick something strong you haven’t used before.">
    <form onSubmit={async e => { e.preventDefault(); try { await api('/auth/reset', { method: 'POST', body: { token: q.get('token'), password: p } }); nav('/login') } catch (x) { setErr(x.message) } }}><Alert>{err}</Alert>
      <Password label="New password" value={p} onChange={e => setP(e.target.value)} autoComplete="new-password" /><div style={{ margin: '-8px 0 14px' }}><Strength p={p} /></div><button className="btn pri block lg">Update password</button></form></Layout>
}
export function Invite() {
  const { token } = useParams(), { setMe } = useAuth(), nav = useNavigate(), { data, loading, error } = useApi(`/auth/invite/${token}`)
  const [f, setF] = useState({ name: '', password: '' }), [err, setErr] = useState('')
  if (loading) return <Spinner />
  return <Layout mode="register" title={error ? 'Invitation unavailable' : `Join ${data.org}`} sub={error || `You’ve been invited as ${data.role} (${data.email}).`}>
    {!error && <form onSubmit={async e => { e.preventDefault(); try { setMe(await api('/auth/accept-invite', { method: 'POST', body: { token, ...f } })); nav('/app/dashboard') } catch (x) { setErr(x.message) } }}><Alert>{err}</Alert>
      <Field label="Your full name"><input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} required /></Field>
      <Password label="Create a password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} autoComplete="new-password" /><div style={{ margin: '-8px 0 14px' }}><Strength p={f.password} /></div><button className="btn pri block lg">Accept invitation</button></form>}</Layout>
}
