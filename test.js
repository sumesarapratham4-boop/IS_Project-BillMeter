// Integration tests: boots the server on a temp DB and exercises the real HTTP API.  Run: npm test
import { spawn } from 'child_process'
import { totp } from './lib.js'
const PORT = 3999, BASE = `http://localhost:${PORT}/api`
const srv = spawn('node', ['server/index.js'], { env: { ...process.env, PORT, DB_FILE: `/tmp/bm-test-${Date.now()}.db` }, stdio: 'ignore' })
await new Promise(r => setTimeout(r, 3500))
let pass = 0, fail = 0
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  PASS ' : '  FAIL ') + m) }
function client() {
  let cookie = ''
  return async (method, path, body, headers = {}) => {
    const r = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', cookie, ...headers }, body: body ? JSON.stringify(body) : undefined })
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0]
    return { s: r.status, d: await r.json().catch(() => ({})) }
  }
}
try {
  console.log('Authentication')
  const a = client(), b = client(), adm = client()
  ok((await a('POST', '/auth/register', { orgName: 'T', name: 'X', email: 'x@t.com', password: 'weak' })).s === 400, 'weak password rejected')
  let r = await a('POST', '/auth/register', { orgName: 'Test Org', name: 'Tess', email: 'tess@test.org', password: 'Strong#123' })
  ok(r.s === 200 && r.d.user.role === 'owner', 'register creates tenant + owner and signs in')
  ok((await a('POST', '/auth/register', { orgName: 'T', name: 'X', email: 'TESS@test.org', password: 'Strong#123' })).s === 409, 'duplicate email rejected (case-insensitive)')
  ok((await client()('GET', '/dashboard')).s === 401, 'protected route blocks anonymous users')
  const c = client()
  ok((await c('POST', '/auth/login', { email: 'tess@test.org', password: 'nope' })).s === 401, 'wrong password rejected')
  ok((await c('POST', '/auth/login', { email: 'tess@test.org', password: 'Strong#123' })).s === 200, 'login works')
  for (let i = 0; i < 5; i++) await client()('POST', '/auth/login', { email: 'spam@x.com', password: 'x' })
  ok((await client()('POST', '/auth/login', { email: 'spam@x.com', password: 'x' })).s === 429, 'brute-force throttling after repeated failures')

  console.log('Two-factor authentication (TOTP)')
  ok(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59000) === '287082', 'TOTP matches RFC 6238 test vector')
  const sec = (await a('POST', '/auth/2fa/setup')).d.secret
  ok((await a('POST', '/auth/2fa/enable', { code: '000000' })).s === 400, 'wrong 2FA code rejected')
  ok((await a('POST', '/auth/2fa/enable', { code: totp(sec) })).s === 200, 'correct 2FA code enables 2FA')
  const d = client()
  ok((await d('POST', '/auth/login', { email: 'tess@test.org', password: 'Strong#123' })).d.needs2fa === true, 'login now requires a code')
  ok((await d('POST', '/auth/login', { email: 'tess@test.org', password: 'Strong#123', code: totp(sec) })).s === 200, 'login succeeds with valid code')

  console.log('Tenant isolation and roles')
  const acme = client(); await acme('POST', '/auth/login', { email: 'demo@acme.com', password: 'Demo@1234' })
  const nim = client(); await nim('POST', '/auth/login', { email: 'neha@nimbus.io', password: 'Demo@1234' })
  const acmeInv = (await acme('GET', '/invoices')).d
  ok(acmeInv.length >= 3, 'tenant sees its own invoices')
  ok((await nim('GET', '/invoices/' + acmeInv[0].id)).s === 404, "tenant CANNOT read another tenant's invoice (IDOR blocked)")
  ok(!(await nim('GET', '/invoices')).d.some(i => acmeInv.some(x => x.id === i.id)), 'invoice lists never overlap between tenants')
  ok((await acme('GET', '/admin/overview')).s === 403, 'tenant user cannot access admin API')
  const member = client(); await member('POST', '/auth/login', { email: 'rohan@acme.com', password: 'Demo@1234' })
  ok((await member('POST', '/team/invite', { email: 'z@z.com', role: 'member' })).s === 403, 'member role cannot invite (RBAC)')

  console.log('Metering API')
  const key = 'bm_live_demo_acme_key_0000', before = (await acme('GET', '/dashboard')).d.usage.api
  ok((await client()('POST', '/v1/usage', { resource: 'api', quantity: 10 }, { 'x-api-key': 'bad' })).s === 401, 'invalid API key rejected')
  const ev = await client()('POST', '/v1/usage', { resource: 'api', quantity: 1000, idempotency_key: 'evt-1' }, { 'x-api-key': key })
  ok(ev.s === 200 && ev.d.usage.api === before + 1000, 'usage event recorded via API key')
  const dup = await client()('POST', '/v1/usage', { resource: 'api', quantity: 1000, idempotency_key: 'evt-1' }, { 'x-api-key': key })
  ok(dup.d.duplicate === true && (await acme('GET', '/dashboard')).d.usage.api === before + 1000, 'idempotency key prevents double counting')

  console.log('Billing engine')
  const q = (await acme('GET', '/billing')).d
  ok(Math.abs(q.total - (q.subtotal - q.discount - q.credit) * 1.18) < 0.02, 'total = (subtotal - discount - credit) + 18% tax')
  ok((await acme('POST', '/billing/coupon', { code: 'NOPE' })).s === 404, 'invalid coupon rejected')
  await acme('POST', '/billing/coupon', { code: 'LAUNCH25' })
  const q2 = (await acme('GET', '/billing')).d
  ok(Math.abs(q2.discount - q2.subtotal * 0.25) < 0.02, '25% coupon applied to subtotal')
  const orbit = client(); await orbit('POST', '/auth/login', { email: 'priya@orbit.studio', password: 'Demo@1234' })
  const oq = (await orbit('GET', '/billing')).d
  ok(oq.usage.api > oq.plan.api_limit && oq.lines.some(l => l.label.includes('overage')), 'usage over plan limit adds overage line items')
  const inv = (await acme('POST', '/billing/close')).d
  ok(inv.status === 'pending' && inv.number.startsWith('INV-'), 'closing the period generates an invoice')
  ok((await acme('GET', '/dashboard')).d.usage.api === 0, 'usage counter resets for the new period')
  ok((await acme('POST', `/invoices/${inv.id}/pay`, { number: '4000 0000 0000 0002' })).s === 402, 'declined test card fails payment')
  ok((await acme('POST', `/invoices/${inv.id}/pay`, { number: '1234 5678 9012 3456' })).s === 400, 'invalid card number rejected (Luhn check)')
  ok((await acme('POST', `/invoices/${inv.id}/pay`, { number: '4242 4242 4242 4242' })).s === 200, 'valid test card pays the invoice')
  ok((await acme('GET', '/invoices/' + inv.id)).d.status === 'paid', 'invoice status becomes paid')
  const pr = (await acme('POST', '/billing/plan', { planId: 'enterprise', preview: true })).d
  ok(pr.diff > 0 && pr.diff <= 1100, 'upgrade proration is calculated for remaining period')
  const t1 = client(); await t1('POST', '/auth/login', { email: 'sam@fenwick.co', password: 'Demo@1234' })
  ok((await t1('POST', '/team/invite', { email: 'a@fenwick.co', role: 'member' })).s === 200 && (await t1('POST', '/team/invite', { email: 'b@fenwick.co', role: 'member' })).s === 200, 'invites allowed up to the seat limit')
  const lim = await t1('POST', '/team/invite', { email: 'c@fenwick.co', role: 'member' })
  ok(lim.s === 402 && lim.d.upgrade, 'seat limit blocks invites and suggests an upgrade')

  console.log('Audit ledger (hash chain)')
  ok((await acme('GET', '/ledger')).d.verify.ok === true, 'ledger chain verifies')
  await adm('POST', '/auth/login', { email: 'admin@billmeter.io', password: 'Admin@1234' })
  const tid = (await adm('GET', '/admin/tenants')).d.find(t => t.name === 'Acme Corp').id
  await adm('POST', '/admin/tamper/' + tid)
  const tam = (await acme('GET', '/ledger')).d.verify
  ok(tam.ok === false && tam.badSeq > 0, `tampering detected at block #${tam.badSeq}`)
  await adm('POST', '/admin/restore/' + tid)
  ok((await acme('GET', '/ledger')).d.verify.ok === true, 'chain verifies again after restore')
  const ov = (await adm('GET', '/admin/overview')).d
  ok(ov.mrr > 0 && ov.revenue.length > 0, 'admin overview returns MRR and revenue history')
} catch (e) { fail++; console.log('  ERROR', e) }
console.log(`\n${pass} passed, ${fail} failed`)
srv.kill(); process.exit(fail ? 1 : 0)
