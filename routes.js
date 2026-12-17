import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { all, get, run } from './db.js'
import * as L from './lib.js'
const r = Router(), { now, r2 } = L
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const pwOk = p => typeof p === 'string' && p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)
const PWMSG = 'Password needs 8+ characters with an upper-case letter, a lower-case letter and a number'
const A = [L.auth], OWN = [L.auth, L.need('owner', 'admin')], SUPER = [L.auth, L.need('superadmin')]
const err = (res, code, msg, extra = {}) => res.status(code).json({ error: msg, ...extra })
const pubTenant = t => t && { id: t.id, name: t.name, plan_id: t.plan_id, status: t.status, card_brand: t.card_brand, card_last4: t.card_last4, period_start: t.period_start }
const me = u => ({ user: { id: u.id, name: u.name, email: u.email, role: u.role, totp: !!u.totp_enabled }, tenant: pubTenant(u.tenant_id ? get('select * from tenants where id=?', [u.tenant_id]) : null) })
const session = (req, res, u) => res.cookie('bm_token', L.sign(u), { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: 8 * 3600e3 })
const status = i => (i.status === 'pending' && i.due_at < now() ? 'overdue' : i.status)
const inv = i => ({ ...i, status: status(i), lines: JSON.parse(i.lines) })

/* ===== authentication ===== */
r.post('/auth/register', (req, res) => {
  const { orgName, name, email, password } = req.body || {}
  if (!orgName?.trim() || !name?.trim()) return err(res, 400, 'Organization and your name are required')
  if (!EMAIL.test(email || '')) return err(res, 400, 'Enter a valid email address')
  if (!pwOk(password)) return err(res, 400, PWMSG)
  if (get('select id from users where email=?', [email.toLowerCase()])) return err(res, 409, 'An account with this email already exists')
  const ts = now(), tid = run("insert into tenants(name,plan_id,period_start,created_at) values(?,?,?,?)", [orgName.trim(), 'starter', ts, ts])
  const uid = run('insert into users(tenant_id,email,name,password_hash,role,created_at) values(?,?,?,?,?,?)', [tid, email.toLowerCase(), name.trim(), bcrypt.hashSync(password, 10), 'owner', ts])
  L.ledger(tid, 'tenant_created', { name: orgName.trim(), plan: 'starter' })
  L.notify(tid, 'info', `Welcome to BillMeter, ${name.split(' ')[0]}! Your workspace is ready.`)
  const u = get('select * from users where id=?', [uid]); session(req, res, u); res.json(me(u))
})
r.post('/auth/login', (req, res) => {
  const { email = '', password = '', code } = req.body || {}, key = req.ip + email.toLowerCase()
  if (L.throttle(key)) return err(res, 429, 'Too many failed attempts. Try again in 10 minutes.')
  const u = get('select * from users where email=?', [email.toLowerCase()])
  if (!u || !bcrypt.compareSync(password, u.password_hash)) { L.failed(key); return err(res, 401, 'Incorrect email or password') }
  if (u.status !== 'active') return err(res, 403, 'This account has been disabled')
  if (u.totp_enabled) {
    if (!code) return res.json({ needs2fa: true })
    if (!L.checkTotp(u.totp_secret, code)) { L.failed(key); return err(res, 401, 'Invalid authentication code') }
  }
  L.cleared(key); run('update users set last_login=? where id=?', [now(), u.id]); session(req, res, u); res.json(me(u))
})
r.post('/auth/logout', (req, res) => { res.clearCookie('bm_token'); res.json({ ok: true }) })
r.get('/auth/me', A, (req, res) => res.json(me(req.user)))
r.post('/auth/password', A, (req, res) => {
  const { current, next } = req.body || {}
  if (!bcrypt.compareSync(current || '', req.user.password_hash)) return err(res, 400, 'Current password is incorrect')
  if (!pwOk(next)) return err(res, 400, PWMSG)
  run('update users set password_hash=? where id=?', [bcrypt.hashSync(next, 10), req.user.id]); res.json({ ok: true })
})
r.post('/auth/forgot', (req, res) => {
  const u = get('select * from users where email=?', [String(req.body?.email || '').toLowerCase()]), out = { ok: true }
  if (u) { const t = L.token(20); run('update users set reset_token=?,reset_exp=? where id=?', [L.sha(t), new Date(Date.now() + 30 * 60000).toISOString(), u.id]); out.demoLink = `/reset?token=${t}` }
  res.json(out) // demo mode: a real deployment would email this link instead of returning it
})
r.post('/auth/reset', (req, res) => {
  const { token, password } = req.body || {}
  if (!pwOk(password)) return err(res, 400, PWMSG)
  const u = get('select * from users where reset_token=? and reset_exp>?', [L.sha(String(token)), now()])
  if (!u) return err(res, 400, 'This reset link is invalid or has expired')
  run('update users set password_hash=?,reset_token=null,reset_exp=null where id=?', [bcrypt.hashSync(password, 10), u.id]); res.json({ ok: true })
})
r.post('/auth/2fa/setup', A, (req, res) => {
  const s = L.newSecret(); run('update users set totp_secret=?,totp_enabled=0 where id=?', [s, req.user.id])
  res.json({ secret: s, uri: `otpauth://totp/BillMeter:${req.user.email}?secret=${s}&issuer=BillMeter` })
})
r.post('/auth/2fa/enable', A, (req, res) => {
  if (!req.user.totp_secret || !L.checkTotp(req.user.totp_secret, req.body?.code)) return err(res, 400, 'That code is not correct')
  run('update users set totp_enabled=1 where id=?', [req.user.id]); res.json({ ok: true })
})
r.post('/auth/2fa/disable', A, (req, res) => {
  if (!bcrypt.compareSync(req.body?.password || '', req.user.password_hash)) return err(res, 400, 'Password is incorrect')
  run('update users set totp_enabled=0,totp_secret=null where id=?', [req.user.id]); res.json({ ok: true })
})
r.get('/auth/invite/:token', (req, res) => {
  const i = get('select * from invites where token=? and accepted=0', [req.params.token]); if (!i) return err(res, 404, 'This invitation is no longer valid')
  res.json({ email: i.email, role: i.role, org: get('select name from tenants where id=?', [i.tenant_id]).name })
})
r.post('/auth/accept-invite', (req, res) => {
  const { token, name, password } = req.body || {}, i = get('select * from invites where token=? and accepted=0', [token])
  if (!i) return err(res, 404, 'This invitation is no longer valid')
  if (!name?.trim()) return err(res, 400, 'Your name is required')
  if (!pwOk(password)) return err(res, 400, PWMSG)
  if (get('select id from users where email=?', [i.email])) return err(res, 409, 'An account with this email already exists')
  const uid = run('insert into users(tenant_id,email,name,password_hash,role,created_at) values(?,?,?,?,?,?)', [i.tenant_id, i.email, name.trim(), bcrypt.hashSync(password, 10), i.role, now()])
  run('update invites set accepted=1 where id=?', [i.id]); L.ledger(i.tenant_id, 'seat_added', { email: i.email, role: i.role })
  L.notify(i.tenant_id, 'info', `${name.trim()} joined your workspace`)
  const u = get('select * from users where id=?', [uid]); session(req, res, u); res.json(me(u))
})

/* ===== tenant: dashboard, usage, billing ===== */
r.get('/plans', (req, res) => res.json(all('select * from plans order by price')))
r.get('/dashboard', A, (req, res) => {
  const t = req.tenant, q = L.quote(t), p = q.plan
  res.json({
    plan: p, usage: q.usage, estimate: q.total, daily: L.dailySeries(t.id, 'api', 14, new Date(Date.now() - 14 * 864e5).toISOString()),
    activity: all('select type,ts from ledger where tenant_id=? order by id desc limit 6', [t.id]),
    unpaid: all("select count(*) c from invoices where tenant_id=? and status in ('pending','failed')", [t.id])[0].c,
  })
})
r.get('/usage', A, (req, res) => {
  const t = req.tenant, days = 30, since = new Date(Date.now() - days * 864e5).toISOString()
  res.json({ plan: get('select * from plans where id=?', [t.plan_id]), usage: L.usage(t), api: L.dailySeries(t.id, 'api', days, since), storage: L.dailySeries(t.id, 'storage', days, since),
    events: all('select resource,quantity,source,created_at from usage_events where tenant_id=? order by id desc limit 25', [t.id]) })
})
r.post('/usage/simulate', A, (req, res) => {
  const { resource, quantity } = req.body || {}
  if (!['api', 'storage'].includes(resource) || !(quantity > 0 && quantity <= 1e6)) return err(res, 400, 'Invalid usage event')
  res.json(L.addUsage(req.tenant, resource, +quantity, 'dashboard'))
})
r.get('/billing', A, (req, res) => {
  const t = req.tenant, q = L.quote(t), c = t.coupon_id ? get('select code,pct from coupons where id=?', [t.coupon_id]) : null
  res.json({ ...q, coupon: c, card: t.card_last4 ? { brand: t.card_brand, last4: t.card_last4 } : null, periodStart: t.period_start, credit: t.credit })
})
r.post('/billing/close', OWN, (req, res) => res.json(inv(L.closePeriod(req.tenant))))
r.post('/billing/card', OWN, (req, res) => {
  const c = L.parseCard(req.body); if (c.error) return err(res, 400, c.error)
  run('update tenants set card_brand=?,card_last4=?,card_ok=? where id=?', [c.brand, c.last4, c.ok, req.tenant.id]); res.json({ brand: c.brand, last4: c.last4 })
})
r.post('/billing/coupon', OWN, (req, res) => {
  const c = get('select * from coupons where code=? and active=1', [String(req.body?.code || '').trim().toUpperCase()])
  if (!c) return err(res, 404, 'That coupon code is not valid')
  run('update tenants set coupon_id=? where id=?', [c.id, req.tenant.id]); run('update coupons set uses=uses+1 where id=?', [c.id]); res.json({ code: c.code, pct: c.pct })
})
r.post('/billing/plan', OWN, (req, res) => {
  const { planId, preview } = req.body || {}, t = req.tenant
  if (!get('select id from plans where id=?', [planId]) || planId === t.plan_id) return err(res, 400, 'Choose a different plan')
  const pr = L.prorate(t, planId), u = L.usage(t)
  if (u.seats > pr.to.seat_limit) return err(res, 400, `You have ${u.seats} seats in use; ${pr.to.name} allows ${pr.to.seat_limit}. Remove members first.`)
  if (preview) return res.json(pr)
  let invoice = null
  run('update tenants set plan_id=? where id=?', [planId, t.id])
  if (pr.diff > 0) { const tax = r2(pr.diff * 0.18); invoice = inv(L.createInvoice(t, [{ label: `Proration: ${pr.from.name} → ${pr.to.name} (${Math.round(pr.remaining * 100)}% of period left)`, amount: pr.diff }], pr.diff, 0, tax, r2(pr.diff + tax), now(), now())) }
  else if (pr.diff < 0) run('update tenants set credit=credit+? where id=?', [-pr.diff, t.id])
  L.ledger(t.id, 'plan_changed', { from: pr.from.id, to: pr.to.id, proration: pr.diff })
  L.notify(t.id, 'info', `Plan changed: ${pr.from.name} → ${pr.to.name}`); res.json({ ...pr, invoice })
})
r.get('/invoices', A, (req, res) => res.json(all('select * from invoices where tenant_id=? order by id desc', [req.tenant.id]).map(inv)))
r.get('/invoices/:id', A, (req, res) => {
  const i = get('select * from invoices where id=? and tenant_id=?', [req.params.id, req.tenant.id]); if (!i) return err(res, 404, 'Invoice not found')
  res.json({ ...inv(i), payments: all('select amount,status,last4,reason,created_at from payments where invoice_id=?', [i.id]) })
})
r.post('/invoices/:id/pay', OWN, (req, res) => {
  const i = get('select * from invoices where id=? and tenant_id=?', [req.params.id, req.tenant.id]); if (!i) return err(res, 404, 'Invoice not found')
  if (i.status === 'paid') return err(res, 400, 'This invoice is already paid')
  let c
  if (req.body?.number) { c = L.parseCard(req.body); if (c.error) return err(res, 400, c.error); if (req.body.save) run('update tenants set card_brand=?,card_last4=?,card_ok=? where id=?', [c.brand, c.last4, c.ok, req.tenant.id]) }
  else { if (!req.tenant.card_last4) return err(res, 400, 'Add a payment method first'); c = { last4: req.tenant.card_last4, ok: !!req.tenant.card_ok } }
  const ok = L.charge(i, req.tenant, c)
  res.status(ok ? 200 : 402).json(ok ? { ok } : { error: 'Your card was declined. Try a different payment method.' })
})

/* ===== team, API keys, notifications, ledger ===== */
r.get('/team', A, (req, res) => {
  const t = req.tenant, p = get('select * from plans where id=?', [t.plan_id])
  res.json({ seatLimit: p.seat_limit, members: all('select id,name,email,role,status,last_login from users where tenant_id=? order by id', [t.id]), invites: all('select id,email,role,token from invites where tenant_id=? and accepted=0', [t.id]) })
})
r.post('/team/invite', OWN, (req, res) => {
  const { email, role } = req.body || {}, t = req.tenant, p = get('select * from plans where id=?', [t.plan_id])
  if (!EMAIL.test(email || '')) return err(res, 400, 'Enter a valid email address')
  if (!['admin', 'member'].includes(role)) return err(res, 400, 'Invalid role')
  if (get('select id from users where email=?', [email.toLowerCase()])) return err(res, 409, 'That person already has an account')
  if (L.usage(t).seats >= p.seat_limit) return err(res, 402, `Your ${p.name} plan allows ${p.seat_limit} seats. Upgrade to invite more people.`, { upgrade: true })
  const tk = L.token(16); run('insert into invites(tenant_id,email,role,token,created_at) values(?,?,?,?,?)', [t.id, email.toLowerCase(), role, tk, now()])
  res.json({ link: `/invite/${tk}` })
})
r.patch('/team/:id', [L.auth, L.need('owner')], (req, res) => {
  const u = get('select * from users where id=? and tenant_id=?', [req.params.id, req.tenant.id])
  if (!u || u.role === 'owner' || !['admin', 'member'].includes(req.body?.role)) return err(res, 400, 'Cannot change this role')
  run('update users set role=? where id=?', [req.body.role, u.id]); res.json({ ok: true })
})
r.delete('/team/invite/:id', OWN, (req, res) => { run('delete from invites where id=? and tenant_id=?', [req.params.id, req.tenant.id]); res.json({ ok: true }) })
r.delete('/team/:id', OWN, (req, res) => {
  const u = get('select * from users where id=? and tenant_id=?', [req.params.id, req.tenant.id])
  if (!u || u.role === 'owner' || u.id === req.user.id) return err(res, 400, 'Cannot remove this member')
  run('delete from users where id=?', [u.id]); L.ledger(req.tenant.id, 'seat_removed', { email: u.email }); res.json({ ok: true })
})
r.get('/keys', OWN, (req, res) => res.json(all('select id,name,prefix,revoked,created_at,last_used from api_keys where tenant_id=? and revoked=0 order by id desc', [req.tenant.id])))
r.post('/keys', OWN, (req, res) => {
  const k = 'bm_live_' + L.token(18)
  run('insert into api_keys(tenant_id,name,prefix,key_hash,created_at) values(?,?,?,?,?)', [req.tenant.id, String(req.body?.name || 'API key').slice(0, 40), k.slice(0, 12), L.sha(k), now()]); res.json({ key: k })
})
r.delete('/keys/:id', OWN, (req, res) => { run('update api_keys set revoked=1 where id=? and tenant_id=?', [req.params.id, req.tenant.id]); res.json({ ok: true }) })
r.post('/v1/usage', (req, res) => { // public metering API used by the tenant's own apps
  const k = get('select * from api_keys where key_hash=? and revoked=0', [L.sha(String(req.headers['x-api-key'] || ''))])
  if (!k) return err(res, 401, 'Invalid API key')
  const t = get('select * from tenants where id=?', [k.tenant_id]); if (t.status !== 'active') return err(res, 403, 'Workspace suspended')
  const { resource, quantity, idempotency_key } = req.body || {}
  if (!['api', 'storage'].includes(resource) || !(quantity > 0 && quantity <= 1e6)) return err(res, 400, 'resource must be "api" or "storage"; quantity must be > 0')
  run('update api_keys set last_used=? where id=?', [now(), k.id]); res.json(L.addUsage(t, resource, +quantity, 'api:' + k.prefix, idempotency_key))
})
r.get('/notifications', A, (req, res) => res.json(all('select id,type,text,is_read,ts from notifications where tenant_id=? order by id desc limit 50', [req.tenant.id])))
r.post('/notifications/read', A, (req, res) => { run('update notifications set is_read=1 where tenant_id=?', [req.tenant.id]); res.json({ ok: true }) })
r.get('/ledger', A, (req, res) => {
  const t = Number(req.query.tenantId) && req.user.role === 'superadmin' ? Number(req.query.tenantId) : req.tenant?.id
  res.json({ blocks: all('select id,seq,type,data,ts,prev_hash,hash from ledger where tenant_id=? order by seq desc limit 40', [t]).map(b => ({ ...b, data: JSON.parse(b.data) })), verify: L.verify(t) })
})

/* ===== platform admin ===== */
r.get('/admin/overview', SUPER, (req, res) => {
  const one = (s, p) => get(s, p), mrr = one("select coalesce(sum(p.price),0) v from tenants t join plans p on p.id=t.plan_id where t.status='active'").v
  const active = one("select count(*) c from tenants where status='active'").c, total = one('select count(*) c from tenants').c
  res.json({
    mrr, active, total, arpu: active ? r2(mrr / active) : 0,
    churn: total ? r2(one("select count(*) c from tenants where status='cancelled'").c / total * 100) : 0,
    failed: one("select count(*) c from invoices where status='failed'").c, users: one('select count(*) c from users').c,
    revenue: all("select substr(created_at,1,7) m, round(sum(total),2) v from invoices where status='paid' group by m order by m desc limit 6").reverse(),
    plans: all("select p.name,p.color,count(t.id) c from plans p left join tenants t on t.plan_id=p.id and t.status='active' group by p.id order by p.price"),
  })
})
r.get('/admin/tenants', SUPER, (req, res) => res.json(all(`select t.id,t.name,t.plan_id,t.status,t.created_at,p.price,p.name plan,
  (select email from users where tenant_id=t.id and role='owner' limit 1) owner,
  (select count(*) from users where tenant_id=t.id) users,
  (select count(*) from invoices where tenant_id=t.id and status='failed') failed from tenants t join plans p on p.id=t.plan_id order by t.id`)))
r.patch('/admin/tenants/:id', SUPER, (req, res) => {
  const s = req.body?.status; if (!['active', 'suspended', 'cancelled'].includes(s)) return err(res, 400, 'Invalid status')
  run('update tenants set status=?,cancelled_at=? where id=?', [s, s === 'cancelled' ? now() : null, req.params.id]); L.ledger(Number(req.params.id), 'tenant_status', { status: s }); res.json({ ok: true })
})
r.get('/admin/coupons', SUPER, (req, res) => res.json(all('select * from coupons order by id')))
r.post('/admin/coupons', SUPER, (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase(), pct = Number(req.body?.pct)
  if (!/^[A-Z0-9]{3,20}$/.test(code) || !(pct >= 1 && pct <= 100)) return err(res, 400, 'Code (3-20 letters/numbers) and discount 1-100% required')
  if (get('select id from coupons where code=?', [code])) return err(res, 409, 'Coupon code already exists')
  run('insert into coupons(code,pct) values(?,?)', [code, pct]); res.json({ ok: true })
})
r.post('/admin/tamper/:tid', SUPER, (req, res) => { // demo: edit a historical record without recomputing its hash
  const tid = Number(req.params.tid), e = get('select * from ledger where tenant_id=? order by seq limit 1 offset 2', [tid]) || get('select * from ledger where tenant_id=? order by seq limit 1', [tid])
  if (!e || get('select * from tamper where tenant_id=?', [tid])) return err(res, 400, 'Nothing to tamper with')
  run('insert into tamper(tenant_id,ledger_id,orig) values(?,?,?)', [tid, e.id, e.data]); run('update ledger set data=? where id=?', [JSON.stringify({ ...JSON.parse(e.data), ALTERED: true }), e.id]); res.json({ ok: true })
})
r.post('/admin/restore/:tid', SUPER, (req, res) => {
  const t = get('select * from tamper where tenant_id=?', [req.params.tid]); if (!t) return err(res, 400, 'No tampering to undo')
  run('update ledger set data=? where id=?', [t.orig, t.ledger_id]); run('delete from tamper where tenant_id=?', [t.tenant_id]); res.json({ ok: true })
})
export default r
