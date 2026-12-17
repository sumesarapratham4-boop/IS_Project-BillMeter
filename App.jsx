import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, BarChart3, CreditCard, Receipt, Layers, Users, Code2, Link2, Bell, ShieldCheck, LogOut, Gauge } from 'lucide-react'
import { useAuth, api } from './api.jsx'
import { Logo } from './art.jsx'
import { Spinner, Badge, Avatar } from './ui.jsx'
import Landing from './pages/Landing.jsx'
import { Login, Register, Forgot, Reset, Invite } from './pages/Auth.jsx'
import { Dashboard, Usage, Billing, Invoices, Plans } from './pages/Tenant.jsx'
import { Team, Developers, Notifications, Security, LedgerPage } from './pages/More.jsx'
import { Admin, AdminLedger } from './pages/Admin.jsx'

function Guard({ role, children }) {
  const { me } = useAuth()
  if (me === undefined) return <Spinner />
  if (!me) return <Navigate to="/login" replace />
  const sa = me.user.role === 'superadmin'
  if (role === 'admin' && !sa) return <Navigate to="/app/dashboard" replace />
  if (role === 'tenant' && sa) return <Navigate to="/admin" replace />
  return children
}
const TENANT_NAV = [['dashboard', 'Dashboard', LayoutDashboard], ['usage', 'Usage', BarChart3], ['billing', 'Billing', CreditCard], ['invoices', 'Invoices', Receipt], ['plans', 'Plans', Layers], ['team', 'Team', Users], ['developers', 'Developers', Code2], ['ledger', 'Audit ledger', Link2], ['notifications', 'Notifications', Bell], ['security', 'Security', ShieldCheck]]
const ADMIN_NAV = [['', 'Overview', Gauge], ['ledger', 'Audit ledger', Link2]]
function Shell({ admin }) {
  const { me, logout } = useAuth(), loc = useLocation(), [unread, setUnread] = useState(0)
  useEffect(() => { if (!admin) api('/notifications').then(n => setUnread(n.filter(x => !x.is_read).length)).catch(() => {}) }, [loc.pathname, admin])
  const base = admin ? '/admin' : '/app', nav = admin ? ADMIN_NAV : TENANT_NAV
  return <div className="layout">
    <aside className="side"><Logo light />
      {!admin && me.tenant && <div className="org"><b>{me.tenant.name}</b><Badge>{me.tenant.plan_id}</Badge></div>}
      {nav.map(([to, label, I]) => <NavLink key={to} to={`${base}/${to}`.replace(/\/$/, '')} end={to === ''} className={({ isActive }) => isActive ? 'active' : ''}><I size={18} />{label}{to === 'notifications' && unread > 0 && <span className="count">{unread}</span>}</NavLink>)}
      <div className="sp" /><a href="#" onClick={e => { e.preventDefault(); logout() }}><LogOut size={18} />Sign out</a></aside>
    <div className="content"><header className="topbar"><div className="muted">{admin ? 'Platform administration' : me.tenant?.name}</div>
      <div className="gap"><div style={{ textAlign: 'right' }}><b>{me.user.name}</b><div className="muted sm">{me.user.email}</div></div><Avatar name={me.user.name} /><Badge>{me.user.role}</Badge></div></header>
      <main className="main"><Outlet /></main></div></div>
}
export default function App() {
  return <Routes>
    <Route path="/" element={<Landing />} /><Route path="/login" element={<Login />} /><Route path="/register" element={<Register />} />
    <Route path="/forgot" element={<Forgot />} /><Route path="/reset" element={<Reset />} /><Route path="/invite/:token" element={<Invite />} />
    <Route path="/app" element={<Guard role="tenant"><Shell /></Guard>}>
      <Route index element={<Navigate to="dashboard" replace />} /><Route path="dashboard" element={<Dashboard />} /><Route path="usage" element={<Usage />} /><Route path="billing" element={<Billing />} />
      <Route path="invoices" element={<Invoices />} /><Route path="plans" element={<Plans />} /><Route path="team" element={<Team />} /><Route path="developers" element={<Developers />} />
      <Route path="ledger" element={<LedgerPage />} /><Route path="notifications" element={<Notifications />} /><Route path="security" element={<Security />} /></Route>
    <Route path="/admin" element={<Guard role="admin"><Shell admin /></Guard>}><Route index element={<Admin />} /><Route path="ledger" element={<AdminLedger />} /></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
}
