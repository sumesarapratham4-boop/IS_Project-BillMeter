import initSqlJs from 'sql.js'
import fs from 'fs'
import path from 'path'
const FILE = process.env.DB_FILE || path.resolve('data/billmeter.db')
let db, timer
const SCHEMA = `
create table if not exists plans(id text primary key,name text,price real,api_limit integer,storage_limit real,seat_limit integer,api_rate real,color text);
create table if not exists coupons(id integer primary key autoincrement,code text unique,pct integer,active integer default 1,uses integer default 0);
create table if not exists tenants(id integer primary key autoincrement,name text,plan_id text,status text default 'active',coupon_id integer,credit real default 0,card_brand text,card_last4 text,card_ok integer default 1,period_start text,created_at text,cancelled_at text);
create table if not exists users(id integer primary key autoincrement,tenant_id integer,email text unique,name text,password_hash text,role text,status text default 'active',totp_secret text,totp_enabled integer default 0,reset_token text,reset_exp text,created_at text,last_login text);
create table if not exists invites(id integer primary key autoincrement,tenant_id integer,email text,role text,token text,accepted integer default 0,created_at text);
create table if not exists api_keys(id integer primary key autoincrement,tenant_id integer,name text,prefix text,key_hash text,revoked integer default 0,created_at text,last_used text);
create table if not exists usage_events(id integer primary key autoincrement,tenant_id integer,resource text,quantity real,idem text,source text,created_at text);
create unique index if not exists ux_idem on usage_events(tenant_id,idem) where idem is not null;
create index if not exists ix_usage on usage_events(tenant_id,resource,created_at);
create table if not exists invoices(id integer primary key autoincrement,tenant_id integer,number text,period_start text,period_end text,subtotal real,discount real,tax real,total real,status text,lines text,created_at text,due_at text,paid_at text);
create table if not exists payments(id integer primary key autoincrement,invoice_id integer,tenant_id integer,amount real,status text,last4 text,reason text,created_at text);
create table if not exists ledger(id integer primary key autoincrement,tenant_id integer,seq integer,type text,data text,ts text,prev_hash text,hash text);
create table if not exists notifications(id integer primary key autoincrement,tenant_id integer,type text,text text,is_read integer default 0,ts text);
create table if not exists tamper(tenant_id integer primary key,ledger_id integer,orig text);
`
export async function openDb() {
  const SQL = await initSqlJs()
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  db = fs.existsSync(FILE) ? new SQL.Database(fs.readFileSync(FILE)) : new SQL.Database()
  db.exec(SCHEMA)
}
const persist = () => { clearTimeout(timer); timer = setTimeout(() => fs.writeFileSync(FILE, Buffer.from(db.export())), 400) }
const clean = p => p.map(v => (v === undefined ? null : typeof v === 'boolean' ? +v : v))
export function all(sql, p = []) { const st = db.prepare(sql); st.bind(clean(p)); const out = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out }
export const get = (sql, p) => all(sql, p)[0]
export function run(sql, p = []) { db.run(sql, clean(p)); persist(); return db.exec('select last_insert_rowid()')[0].values[0][0] }
