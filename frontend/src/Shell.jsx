import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import { Logo, Page, Card, Badge } from './ui.jsx'

export const PORTAL_LABEL = { patient: 'Patient portal', doctor: 'Doctor portal', staff: 'Hospital / lab portal', admin: 'Administrator portal' }

export default function Shell({ role, nav, children }) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const out = async () => { await signOut(); navigate(`/${role}/login`) }
  return (
    <div className="shell" data-role={role}>
      <div className="topbar"><button onClick={() => setOpen(!open)} aria-label="Menu">☰</button><b>MedShield</b></div>
      <aside className={`side ${open ? 'open' : ''}`} onClick={() => setOpen(false)}>
        <div className="brand"><Logo /> MedShield</div>
        <div className="who"><b>{user.name}</b><span>{user.public_id}</span><br /><span className="portal">{PORTAL_LABEL[role]}</span></div>
        {nav.map(([to, label, icon]) => <NavLink key={to} to={to} end={to === `/${role}`} className={({ isActive }) => 'nav' + (isActive ? ' active' : '')}><span aria-hidden>{icon}</span>{label}</NavLink>)}
        <div className="spacer" />
        <button className="btn sm" onClick={out}>Sign out</button>
      </aside>
      <main className="main">{children}</main>
    </div>
  )
}

// Doctors and hospital staff see only this until an administrator verifies them.
export function PendingGate({ user }) {
  const rejected = user.status === 'rejected'
  return (
    <Page title="Verification required" sub="Your identity must be confirmed by a MedShield administrator before this portal unlocks.">
      <Card>
        <div className="stack">
          <div className={`alert ${rejected ? 'err' : 'warn'}`}>
            {rejected ? `Your verification was rejected. ${user.status_note || ''}` : 'Your account is pending administrator verification. You will be able to sign in to the full portal once it is approved – please sign out and sign in again afterwards.'}
          </div>
          <dl className="kv">
            <dt>Name</dt><dd>{user.name}</dd>
            <dt>MedShield ID</dt><dd className="mono">{user.public_id}</dd>
            <dt>{user.role === 'doctor' ? 'Licence ID' : 'Staff ID'}</dt><dd className="mono">{user.reg_id}</dd>
            {user.specialty && <><dt>Specialty</dt><dd>{user.specialty}</dd></>}
            <dt>{user.role === 'doctor' ? 'Hospital' : 'Organisation'}</dt><dd>{user.hospital || '–'}</dd>
            <dt>Status</dt><dd><Badge kind="amber">{user.status}</Badge></dd>
          </dl>
        </div>
      </Card>
    </Page>
  )
}
