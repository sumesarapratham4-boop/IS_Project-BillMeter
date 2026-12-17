import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Trash2, Plus, UserPlus, KeyRound, ShieldCheck, ShieldAlert, Lock, CheckCircle2 } from 'lucide-react'
import { api, useApi, useAuth } from '../api.jsx'
import { Card, Badge, Spinner, Modal, Field, Meter, Avatar, Empty, useToast, ago, dt } from '../ui.jsx'
import { Head, Load, LABEL } from './Tenant.jsx'

const copy = (t, toast) => { navigator.clipboard?.writeText(t); toast('Copied to clipboard') }

export function Team() {
  const s = useApi('/team'), { me } = useAuth(), toast = useToast(), [open, setOpen] = useState(false), [f, setF] = useState({ email: '', role: 'member' }), [err, setErr] = useState(''), [upg, setUpg] = useState(false), [link, setLink] = useState('')
  const can = ['owner', 'admin'].includes(me.user.role)
  const act = async (fn, msg) => { try { await fn(); msg && toast(msg); s.reload() } catch (e) { toast(e.message, 'bad') } }
  const invite = async e => { e.preventDefault(); setErr(''); setUpg(false); try { const d = await api('/team/invite', { method: 'POST', body: f }); setLink(location.origin + d.link); s.reload() } catch (x) { setErr(x.message); setUpg(!!x.data?.upgrade) } }
  return <><Head title="Team" sub="Manage who has access to this workspace">{can && <button className="btn pri" onClick={() => { setOpen(true); setLink(''); setErr(''); setF({ email: '', role: 'member' }) }}><UserPlus size={16} />Invite member</button>}</Head>
    <Load s={s}>{s.data && <><div style={{ maxWidth: 420, marginBottom: 16 }}><Meter icon={UserPlus} label="Seats used" value={s.data.members.length + s.data.invites.length} max={s.data.seatLimit} /></div>
      <Card><div className="tbl"><table><thead><tr><th>Member</th><th>Role</th><th>Last sign-in</th><th /></tr></thead><tbody>{s.data.members.map((m, i) => <tr key={m.id}><td><div className="gap"><Avatar name={m.name} i={i} /><div><b>{m.name}</b><div className="muted sm">{m.email}</div></div></div></td>
        <td>{me.user.role === 'owner' && m.role !== 'owner' ? <select style={{ width: 120 }} value={m.role} onChange={e => act(() => api('/team/' + m.id, { method: 'PATCH', body: { role: e.target.value } }), 'Role updated')}><option value="admin">Admin</option><option value="member">Member</option></select> : <Badge>{m.role}</Badge>}</td>
        <td className="muted">{m.last_login ? ago(m.last_login) : 'Never'}</td><td className="r">{can && m.role !== 'owner' && m.id !== me.user.id && <button className="btn sm danger" onClick={() => confirm(`Remove ${m.name}?`) && act(() => api('/team/' + m.id, { method: 'DELETE' }), 'Member removed')}><Trash2 size={14} /></button>}</td></tr>)}</tbody></table></div></Card>
      {s.data.invites.length > 0 && <Card style={{ marginTop: 16 }}><h2>Pending invitations</h2>{s.data.invites.map(i => <div className="line" key={i.id}><span>{i.email} <Badge tone="warn">{i.role}</Badge></span><span className="gap"><button className="btn sm" onClick={() => copy(location.origin + '/invite/' + i.token, toast)}><Copy size={13} />Copy link</button><button className="btn sm danger" onClick={() => act(() => api('/team/invite/' + i.id, { method: 'DELETE' }))}><Trash2 size={13} /></button></span></div>)}</Card>}</>}</Load>
    {open && <Modal title="Invite a team member" onClose={() => setOpen(false)}>{link ? <><div className="alert ok">Invitation created. Share this link (no email server in demo mode):</div><div className="code" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{link}</div><button className="btn pri block" style={{ marginTop: 12 }} onClick={() => copy(link, toast)}><Copy size={15} />Copy link</button></>
      : <form onSubmit={invite}>{err && <div className="alert bad" style={{ display: 'block' }}>{err} {upg && <Link to="/app/plans"><b>View plans</b></Link>}</div>}<Field label="Email"><input type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} required /></Field>
        <Field label="Role"><select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}><option value="member">Member — usage, invoices (view)</option><option value="admin">Admin — billing, team, API keys</option></select></Field><button className="btn pri block">Create invitation</button></form>}</Modal>}</>
}

export function Developers() {
  const s = useApi('/keys'), toast = useToast(), [name, setName] = useState(''), [modal, setModal] = useState(false), [key, setKey] = useState('')
  const create = async e => { e.preventDefault(); const d = await api('/keys', { method: 'POST', body: { name } }); setKey(d.key); s.reload() }
  const snippet = `curl -X POST ${location.origin}/api/v1/usage \\\n  -H "x-api-key: YOUR_SECRET_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '{"resource":"api","quantity":250,"idempotency_key":"evt_001"}'`
  return <><Head title="Developers" sub="Send usage events from your own application"><button className="btn pri" onClick={() => { setModal(true); setKey(''); setName('') }}><Plus size={16} />New API key</button></Head>
    <div className="grid g2"><Card><h2><KeyRound size={15} style={{ verticalAlign: -2 }} /> API keys</h2><Load s={s}>{s.data?.length ? s.data.map(k => <div className="line" key={k.id}><span><b>{k.name}</b><div className="muted sm mono">{k.prefix}••••••••</div></span><span className="gap"><span className="muted sm">{k.last_used ? 'used ' + ago(k.last_used) : 'never used'}</span><button className="btn sm danger" onClick={async () => { await api('/keys/' + k.id, { method: 'DELETE' }); s.reload() }}>Revoke</button></span></div>) : <Empty>No active keys</Empty>}</Load></Card>
      <Card><h2>Metering API</h2><p className="muted" style={{ marginBottom: 10 }}>Keys are shown once and stored only as a SHA-256 hash. Reusing an <code>idempotency_key</code> never double-counts.</p><div className="code">{snippet}</div><button className="btn sm" style={{ marginTop: 10 }} onClick={() => copy(snippet, toast)}><Copy size={13} />Copy example</button></Card></div>
    {modal && <Modal title="Create API key" onClose={() => setModal(false)}>{key ? <><div className="alert warn" style={{ display: 'block' }}>Copy this key now — you won’t be able to see it again.</div><div className="code" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>{key}</div><button className="btn pri block" style={{ marginTop: 12 }} onClick={() => copy(key, toast)}><Copy size={15} />Copy key</button></>
      : <form onSubmit={create}><Field label="Key name"><input value={name} onChange={e => setName(e.target.value)} placeholder="Production server" required /></Field><button className="btn pri block">Generate key</button></form>}</Modal>}</>
}

export function Notifications() {
  const s = useApi('/notifications'), C = { ok: '#10b981', warn: '#f59e0b', bad: '#ef4444', info: '#6366f1' }
  return <><Head title="Notifications" sub="Billing alerts and usage warnings"><button className="btn" onClick={async () => { await api('/notifications/read', { method: 'POST' }); s.reload() }}>Mark all as read</button></Head>
    <Load s={s}><Card>{s.data?.length ? s.data.map(n => <div key={n.id} className={'note ' + (n.is_read ? '' : 'unread')}><div className="dot" style={{ background: C[n.type] }} /><div style={{ flex: 1 }}>{n.text}</div><span className="muted sm">{ago(n.ts)}</span></div>) : <Empty>You’re all caught up.</Empty>}</Card></Load></>
}

export function Security() {
  const { me, load } = useAuth(), toast = useToast(), [pw, setPw] = useState({ current: '', next: '' }), [sec, setSec] = useState(null), [code, setCode] = useState(''), [off, setOff] = useState('')
  const wrap = fn => async e => { e?.preventDefault(); try { await fn() } catch (x) { toast(x.message, 'bad') } }
  return <><Head title="Security" sub="Protect your account" />
    <div className="grid g2"><Card><h2><Lock size={15} style={{ verticalAlign: -2 }} /> Profile</h2><div className="line"><span className="muted">Name</span><b>{me.user.name}</b></div><div className="line"><span className="muted">Email</span><b>{me.user.email}</b></div><div className="line"><span className="muted">Role</span><Badge>{me.user.role}</Badge></div>
      <h2 style={{ marginTop: 20 }}>Change password</h2><form onSubmit={wrap(async () => { await api('/auth/password', { method: 'POST', body: pw }); toast('Password updated'); setPw({ current: '', next: '' }) })}>
        <Field label="Current password"><input type="password" value={pw.current} onChange={e => setPw({ ...pw, current: e.target.value })} required /></Field><Field label="New password" hint="8+ characters with upper, lower and a number"><input type="password" value={pw.next} onChange={e => setPw({ ...pw, next: e.target.value })} required /></Field><button className="btn pri">Update password</button></form></Card>
      <Card><div className="row"><h2>Two-factor authentication</h2>{me.user.totp ? <Badge tone="ok">Enabled</Badge> : <Badge tone="warn">Off</Badge>}</div>
        {me.user.totp ? <><p className="muted" style={{ marginBottom: 12 }}><ShieldCheck size={15} style={{ verticalAlign: -3 }} /> A code from your authenticator app is required at every sign-in.</p>
          <form onSubmit={wrap(async () => { await api('/auth/2fa/disable', { method: 'POST', body: { password: off } }); setOff(''); await load(); toast('Two-factor disabled', 'warn') })}><Field label="Confirm your password to disable"><input type="password" value={off} onChange={e => setOff(e.target.value)} required /></Field><button className="btn danger">Disable 2FA</button></form></>
          : !sec ? <><p className="muted" style={{ marginBottom: 12 }}><ShieldAlert size={15} style={{ verticalAlign: -3 }} /> Add a second step to sign-in using Google Authenticator, Authy or any TOTP app.</p><button className="btn pri" onClick={wrap(async () => setSec(await api('/auth/2fa/setup', { method: 'POST' })))}>Set up two-factor</button></>
            : <><p className="muted">1. In your authenticator app choose “enter a setup key” and type:</p><div className="code" style={{ margin: '8px 0', fontSize: 15, letterSpacing: '.1em' }}>{sec.secret}</div><p className="muted" style={{ marginBottom: 10 }}>2. Enter the 6-digit code it shows:</p>
              <form onSubmit={wrap(async () => { await api('/auth/2fa/enable', { method: 'POST', body: { code } }); setSec(null); setCode(''); await load(); toast('Two-factor enabled') })}><Field label="Authentication code"><input value={code} onChange={e => setCode(e.target.value)} maxLength={6} inputMode="numeric" required /></Field><button className="btn pri">Verify and enable</button></form></>}</Card></div></>
}

export function LedgerView({ tenantId }) {
  const s = useApi('/ledger' + (tenantId ? `?tenantId=${tenantId}` : ''))
  return <Load s={s}>{s.data && <><div className={'alert ' + (s.data.verify.ok ? 'ok' : 'bad')}>{s.data.verify.ok ? <CheckCircle2 size={19} /> : <ShieldAlert size={19} />}{s.data.verify.ok ? `Chain verified — ${s.data.verify.blocks} blocks, no tampering detected` : `Tampering detected at block #${s.data.verify.badSeq} — the hash chain is broken`}</div>
    <div className="chain">{s.data.blocks.map(b => <Card key={b.id} className={'block ' + (!s.data.verify.ok && b.seq === s.data.verify.badSeq ? 'bad' : '')}><div className="row"><b>#{b.seq} · {LABEL[b.type] || b.type}</b><span className="muted sm">{dt(b.ts)} {new Date(b.ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span></div>
      <div className="hash" style={{ margin: '6px 0' }}>data: {JSON.stringify(b.data)}</div><div className="hash">hash: <b style={{ color: '#7c3aed' }}>{b.hash}</b></div><div className="hash">prev: {b.prev_hash}</div></Card>)}</div></>}</Load>
}
export const LedgerPage = () => <><Head title="Audit ledger" sub="Every billing event is SHA-256 hash-chained to the one before it — altering history breaks the chain" /><LedgerView /></>
