import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import { all, get, run } from './db.js'
const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-in-production'
export const now = () => new Date().toISOString()
export const r2 = n => Math.round(n * 100) / 100
export const sha = s => crypto.createHash('sha256').update(s).digest('hex')
export const token = (n = 16) => crypto.randomBytes(n).toString('hex')

/* ---------- auth ---------- */
export const sign = u => jwt.sign({ id: u.id }, SECRET, { expiresIn: '8h' })
const cookies = h => Object.fromEntries((h || '').split(';').filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1))] }))
export function auth(req, res, next) {
  const t = cookies(req.headers.cookie).bm_token
  if (!t) return res.status(401).json({ error: 'Please sign in' })
  try {
    const u = get('select * from users where id=?', [jwt.verify(t, SECRET).id])
    if (!u || u.status !== 'active') return res.status(401).json({ error: 'Account disabled' })
    req.user = u
    req.tenant = u.tenant_id ? get('select * from tenants where id=?', [u.tenant_id]) : null
    if (req.tenant?.status === 'suspended') return res.status(403).json({ error: 'This workspace is suspended. Contact support.' })
    next()
  } catch { res.status(401).json({ error: 'Session expired' }) }
}
export const need = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have permission to do that' })
const fails = new Map()
export function throttle(key) { const f = fails.get(key); return f && f.n >= 5 && Date.now() - f.t < 600000 }
export const failed = key => { const f = fails.get(key) || { n: 0 }; fails.set(key, { n: f.n + 1, t: Date.now() }) }
export const cleared = key => fails.delete(key)

/* ---------- TOTP (RFC 6238) for two-factor auth ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function newSecret() { let bits = ''; for (const x of crypto.randomBytes(10)) bits += x.toString(2).padStart(8, '0'); let s = ''; for (let i = 0; i < bits.length; i += 5) s += B32[parseInt(bits.slice(i, i + 5), 2)]; return s }
const b32dec = s => { let bits = ''; for (const c of s) bits += B32.indexOf(c).toString(2).padStart(5, '0'); const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) o.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(o) }
export function totp(secret, t = Date.now()) {
  const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(Math.floor(t / 30000)))
  const h = crypto.createHmac('sha1', b32dec(secret)).update(b).digest(), o = h[19] & 15
  return String(((h[o] & 0x7f) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 1e6).padStart(6, '0')
}
export const checkTotp = (s, code) => [-1, 0, 1].some(d => totp(s, Date.now() + d * 30000) === String(code).trim())

/* ---------- notifications + tamper-evident ledger (one hash chain per tenant) ---------- */
export const notify = (tenantId, type, text) => run('insert into notifications(tenant_id,type,text,ts) values(?,?,?,?)', [tenantId, type, text, now()])
const body = (type, tenantId, data, ts) => JSON.stringify({ type, tenantId, data, ts })
export function ledger(tenantId, type, data, ts = now()) {
  const last = get('select hash,seq from ledger where tenant_id=? order by seq desc limit 1', [tenantId])
  const prev = last?.hash || 'GENESIS', seq = (last?.seq || 0) + 1
  run('insert into ledger(tenant_id,seq,type,data,ts,prev_hash,hash) values(?,?,?,?,?,?,?)', [tenantId, seq, type, JSON.stringify(data), ts, prev, sha(prev + body(type, tenantId, data, ts))])
}
export function verify(tenantId) {
  let prev = 'GENESIS'
  const rows = all('select * from ledger where tenant_id=? order by seq', [tenantId])
  for (const e of rows) {
    if (e.prev_hash !== prev || e.hash !== sha(prev + body(e.type, e.tenant_id, JSON.parse(e.data), e.ts))) return { ok: false, blocks: rows.length, badSeq: e.seq }
    prev = e.hash
  }
  return { ok: true, blocks: rows.length }
}

/* ---------- usage metering ---------- */
export function usage(t) {
  const api = get("select coalesce(sum(quantity),0) v from usage_events where tenant_id=? and resource='api' and created_at>=?", [t.id, t.period_start]).v
  const st = get("select coalesce(sum(quantity),0) v from usage_events where tenant_id=? and resource='storage'", [t.id]).v
  const seats = get('select count(*) c from users where tenant_id=?', [t.id]).c + get('select count(*) c from invites where tenant_id=? and accepted=0', [t.id]).c
  return { api, storage: r2(Math.max(0, st)), seats }
}
export function addUsage(t, resource, quantity, source, idem) {
  const p = get('select * from plans where id=?', [t.plan_id]), before = usage(t)
  try { run('insert into usage_events(tenant_id,resource,quantity,idem,source,created_at) values(?,?,?,?,?,?)', [t.id, resource, quantity, idem || null, source, now()]) }
  catch (e) { if (/UNIQUE/i.test(String(e))) return { duplicate: true }; throw e }
  const after = usage(t), lim = resource === 'api' ? p.api_limit : p.storage_limit, label = resource === 'api' ? 'API calls' : 'Storage'
  const b = before[resource] / lim, a = after[resource] / lim
  if (a >= 1 && b < 1) notify(t.id, 'bad', `${label} exceeded your ${p.name} plan limit — overage charges now apply`)
  else if (a >= 0.8 && b < 0.8) notify(t.id, 'warn', `${label} reached 80% of your ${p.name} plan limit`)
  return { duplicate: false, usage: after }
}
export function dailySeries(tenantId, resource, days, since) {
  const rows = all("select substr(created_at,1,10) d, sum(quantity) v from usage_events where tenant_id=? and resource=? and created_at>=? group by d", [tenantId, resource, since])
  const m = Object.fromEntries(rows.map(r => [r.d, r.v]))
  return Array.from({ length: days }, (_, i) => { const d = new Date(Date.now() - (days - 1 - i) * 864e5).toISOString().slice(0, 10); return { label: d.slice(5), value: m[d] || 0 } })
}

/* ---------- billing engine: base fee + tiered overage + coupon + credit + 18% GST ---------- */
export function quote(t) {
  const p = get('select * from plans where id=?', [t.plan_id]), u = usage(t)
  const lines = [{ label: `${p.name} plan (monthly base fee)`, amount: p.price }]
  const over = Math.max(0, u.api - p.api_limit)
  if (over) {
    const t1 = Math.min(over, 50000), t2 = over - t1
    lines.push({ label: `API overage, tier 1 (${t1.toLocaleString()} calls × $${p.api_rate})`, amount: r2(t1 * p.api_rate) })
    if (t2) lines.push({ label: `API overage, tier 2 (${t2.toLocaleString()} calls × $${(p.api_rate * 0.7).toFixed(4)}, 30% volume discount)`, amount: r2(t2 * p.api_rate * 0.7) })
  }
  const os = Math.max(0, u.storage - p.storage_limit)
  if (os) lines.push({ label: `Storage overage (${os.toFixed(1)} GB × $0.50)`, amount: r2(os * 0.5) })
  const subtotal = r2(lines.reduce((a, l) => a + l.amount, 0))
  let discount = 0
  if (t.coupon_id) { const c = get('select * from coupons where id=?', [t.coupon_id]); discount = r2(subtotal * c.pct / 100); lines.push({ label: `Coupon ${c.code} (${c.pct}% off)`, amount: -discount }) }
  const credit = r2(Math.min(t.credit || 0, subtotal - discount))
  if (credit > 0) lines.push({ label: 'Account credit applied', amount: -credit })
  const taxable = r2(subtotal - discount - credit), tax = r2(taxable * 0.18)
  return { plan: p, usage: u, lines, subtotal, discount, credit, taxable, tax, total: r2(taxable + tax) }
}
export function createInvoice(t, lines, subtotal, discount, tax, total, periodStart, periodEnd) {
  const ts = now(), id = run('insert into invoices(tenant_id,number,period_start,period_end,subtotal,discount,tax,total,status,lines,created_at,due_at) values(?,?,?,?,?,?,?,?,?,?,?,?)',
    [t.id, '', periodStart, periodEnd, subtotal, discount, tax, total, total === 0 ? 'paid' : 'pending', JSON.stringify(lines), ts, new Date(Date.now() + 14 * 864e5).toISOString()])
  const number = `INV-${ts.slice(0, 4)}-${String(id).padStart(5, '0')}`
  run('update invoices set number=? where id=?', [number, id])
  ledger(t.id, 'invoice_generated', { invoice: number, total })
  notify(t.id, 'info', `Invoice ${number} generated for $${total.toFixed(2)}`)
  return get('select * from invoices where id=?', [id])
}
export function closePeriod(t) {
  const q = quote(t), ts = now()
  ledger(t.id, 'usage_aggregated', { api: q.usage.api, storage: q.usage.storage })
  const inv = createInvoice(t, q.lines, q.subtotal, q.discount, q.tax, q.total, t.period_start, ts)
  run('update tenants set period_start=?,coupon_id=null,credit=credit-? where id=?', [ts, q.credit, t.id])
  return inv
}
export function prorate(t, newPlanId) {
  const a = get('select * from plans where id=?', [t.plan_id]), b = get('select * from plans where id=?', [newPlanId])
  const remaining = Math.max(0, 1 - (Date.now() - new Date(t.period_start)) / (30 * 864e5))
  return { from: a, to: b, remaining: r2(remaining), diff: r2((b.price - a.price) * remaining) }
}

/* ---------- simulated payment gateway ---------- */
const luhn = n => { let s = 0, d = false; for (let i = n.length - 1; i >= 0; i--) { let x = +n[i]; if (d) { x *= 2; if (x > 9) x -= 9 } s += x; d = !d } return n.length >= 13 && s % 10 === 0 }
const brandOf = n => n[0] === '4' ? 'Visa' : /^5[1-5]/.test(n) ? 'Mastercard' : /^3[47]/.test(n) ? 'Amex' : 'Card'
export function parseCard(card) {
  const n = String(card?.number || '').replace(/\s/g, '')
  if (!luhn(n)) return { error: 'That card number is not valid' }
  return { last4: n.slice(-4), brand: brandOf(n), ok: n !== '4000000000000002' }
}
export function charge(inv, t, c) {
  run('insert into payments(invoice_id,tenant_id,amount,status,last4,reason,created_at) values(?,?,?,?,?,?,?)', [inv.id, t.id, inv.total, c.ok ? 'succeeded' : 'declined', c.last4, c.ok ? null : 'card_declined', now()])
  if (c.ok) { run("update invoices set status='paid',paid_at=? where id=?", [now(), inv.id]); ledger(t.id, 'payment_succeeded', { invoice: inv.number, amount: inv.total }); notify(t.id, 'ok', `Payment of $${inv.total.toFixed(2)} received for ${inv.number}`) }
  else { run("update invoices set status='failed' where id=?", [inv.id]); ledger(t.id, 'payment_failed', { invoice: inv.number }); notify(t.id, 'bad', `Payment declined for ${inv.number}`) }
  return c.ok
}
