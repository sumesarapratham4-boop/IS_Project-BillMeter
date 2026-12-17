import bcrypt from 'bcryptjs'
import { get, run } from './db.js'
import { ledger, notify, sha, r2 } from './lib.js'
const day = n => new Date(Date.now() - n * 864e5).toISOString()
let seedN = 7
const rnd = () => ((seedN = (seedN * 9301 + 49297) % 233280) / 233280)
export async function seedIfEmpty() {
  if (get('select count(*) c from users').c) return
  const pw = bcrypt.hashSync('Demo@1234', 10)
  for (const p of [['starter', 'Starter', 49, 10000, 10, 3, 0.01, '#0ea5e9'], ['growth', 'Growth', 399, 100000, 50, 10, 0.008, '#7c3aed'], ['enterprise', 'Enterprise', 1499, 1000000, 500, 50, 0.005, '#ec4899']])
    run('insert into plans values(?,?,?,?,?,?,?,?)', p)
  run("insert into coupons(code,pct) values('WELCOME10',10),('LAUNCH25',25)")
  run("insert into users(tenant_id,email,name,password_hash,role,created_at) values(null,?,?,?,?,?)", ['admin@billmeter.io', 'Platform Admin', bcrypt.hashSync('Admin@1234', 10), 'superadmin', day(120)])
  const plans = { starter: 49, growth: 399, enterprise: 1499 }
  const demo = [
    ['Acme Corp', 'growth', 'Atharva Jha', 'demo@acme.com', [['Jaya Fernandes', 'jaya@acme.com', 'admin'], ['Rohan Shah', 'rohan@acme.com', 'member']], 4500, 18],
    ['Nimbus Labs', 'enterprise', 'Neha Rao', 'neha@nimbus.io', [['Karan Mehta', 'karan@nimbus.io', 'admin']], 21000, 120],
    ['Fenwick & Co', 'starter', 'Sam Fenwick', 'sam@fenwick.co', [], 520, 3],
    ['Orbit Studio', 'growth', 'Priya Nair', 'priya@orbit.studio', [['Dev Patel', 'dev@orbit.studio', 'member']], 6500, 40],
    ['Pixelworks', 'starter', 'Liam Chen', 'liam@pixelworks.dev', [], 200, 1.2],
    ['Quantum Retail', 'enterprise', 'Ava Singh', 'ava@quantum.shop', [['Omar Khan', 'omar@quantum.shop', 'admin'], ['Mia Roy', 'mia@quantum.shop', 'member']], 30000, 210],
  ]
  demo.forEach(([name, plan, owner, email, members, perDay, gb], idx) => {
    const tid = run('insert into tenants(name,plan_id,period_start,created_at,card_brand,card_last4,card_ok) values(?,?,?,?,?,?,?)',
      [name, plan, day(18), day(110), 'Visa', idx === 2 ? '0002' : '4242', idx === 2 ? 0 : 1])
    run('insert into users(tenant_id,email,name,password_hash,role,created_at,last_login) values(?,?,?,?,?,?,?)', [tid, email, owner, pw, 'owner', day(110), day(1)])
    members.forEach(([n, e, ro]) => run('insert into users(tenant_id,email,name,password_hash,role,created_at) values(?,?,?,?,?,?)', [tid, e, n, pw, ro, day(60)]))
    ledger(tid, 'tenant_created', { name, plan: 'starter' }, day(110))
    if (plan !== 'starter') ledger(tid, 'plan_changed', { from: 'starter', to: plan, proration: 0 }, day(95))
    run("insert into usage_events(tenant_id,resource,quantity,source,created_at) values(?,?,?,?,?)", [tid, 'storage', gb, 'seed', day(40)])
    for (let d = 30; d >= 0; d--) run("insert into usage_events(tenant_id,resource,quantity,source,created_at) values(?,?,?,?,?)", [tid, 'api', Math.round(perDay * (0.7 + rnd() * 0.6)), 'seed', day(d)])
    for (let m = 3; m >= 1; m--) {
      const base = plans[plan], extra = m === 2 && idx === 3 ? 62.4 : 0, sub = r2(base + extra), tax = r2(sub * 0.18), total = r2(sub + tax)
      const lines = [{ label: `${plan[0].toUpperCase() + plan.slice(1)} plan (monthly base fee)`, amount: base }, ...(extra ? [{ label: 'API overage, tier 1 (7,800 calls × $0.008)', amount: extra }] : [])]
      const st = idx === 2 && m === 1 ? 'failed' : 'paid', ts = day(m * 30 - 12), num = `INV-${ts.slice(0, 4)}-${String(100 * idx + m).padStart(5, '0')}`
      run('insert into invoices(tenant_id,number,period_start,period_end,subtotal,discount,tax,total,status,lines,created_at,due_at,paid_at) values(?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [tid, num, day(m * 30 + 18), ts, sub, 0, tax, total, st, JSON.stringify(lines), ts, day(m * 30 - 26), st === 'paid' ? ts : null])
      ledger(tid, 'invoice_generated', { invoice: num, total }, ts); ledger(tid, st === 'paid' ? 'payment_succeeded' : 'payment_failed', { invoice: num }, ts)
    }
    notify(tid, 'info', 'Welcome to BillMeter! Your workspace is ready.')
    if (idx === 2) notify(tid, 'bad', 'Payment declined for your latest invoice')
    if (idx === 0) { notify(tid, 'warn', 'API calls reached 80% of your Growth plan limit'); const k = 'bm_live_demo_acme_key_0000'; run('insert into api_keys(tenant_id,name,prefix,key_hash,created_at) values(?,?,?,?,?)', [tid, 'Production key', k.slice(0, 12), sha(k), day(30)]) }
  })
}
