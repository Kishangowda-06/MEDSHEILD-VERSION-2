import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import { Field, Logo, useAction } from '../ui.jsx'

export const ROLES = {
  patient: { label: 'Patient', blurb: 'Manage your profile, book appointments, store medical documents and control who can see them.', icon: '🧑' },
  doctor: { label: 'Doctor', blurb: 'Manage availability and appointments, and request patient-approved access to specific records.', icon: '🩺' },
  staff: { label: 'Hospital / Laboratory', blurb: 'Get verified, then submit medical reports for a patient – only after the patient approves.', icon: '🏥' },
  admin: { label: 'Administrator', blurb: 'Verify doctors and staff, review security alerts and the tamper-evident audit log.', icon: '🛡️' },
}

export function Landing() {
  return (
    <div className="land">
      <header><div className="brand"><Logo size={34} /> MedShield</div><span className="muted small">AI-powered secure healthcare platform</span></header>
      <section className="hero">
        <h1>Your health records, protected and under your control.</h1>
        <p>MedShield combines appointment booking, an encrypted medical vault, patient-controlled consent, tamper detection and AI security monitoring. Choose your portal to continue – each role has its own sign-in.</p>
      </section>
      <section className="portals">
        {Object.entries(ROLES).map(([k, r]) => (
          <div key={k} className="portal-card" data-role={k}>
            <div style={{ fontSize: 30 }}>{r.icon}</div>
            <h3>{r.label}</h3><p>{r.blurb}</p>
            <Link className="btn" to={`/${k}/login`}>Sign in</Link>
            {k !== 'admin' && <Link className="btn ghost" to={`/${k}/register`}>Create account</Link>}
          </div>
        ))}
      </section>
      <section className="features">
        <div><b>Consent-based sharing</b>Doctors request access; you approve specific documents for a limited time and can revoke instantly.</div>
        <div><b>Encrypted + fingerprinted</b>Every file is encrypted at rest and its SHA-256 fingerprint is re-checked on download.</div>
        <div><b>Verified professionals</b>Doctors and lab staff are verified by an administrator against their name and licence / staff ID.</div>
        <div><b>AI anomaly monitoring</b>Unusual access patterns raise alerts for review – monitoring never grants or blocks access.</div>
      </section>
    </div>
  )
}

function OtherPortals({ role }) {
  return (
    <div className="other-portals">
      <span>Other portals:</span>
      {Object.entries(ROLES).filter(([k]) => k !== role).map(([k, r]) => <Link key={k} to={`/${k}/login`}>{r.label}</Link>)}
      <Link to="/">Home</Link>
    </div>
  )
}

export function Login({ role }) {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ email: '', password: '' })
  const [err, setErr] = useState('')
  const [run, busy] = useAction()
  const [needsSetup, setNeedsSetup] = useState(false)
  useEffect(() => { if (role === 'admin') api('/auth/setup-status', { auth: false }).then((r) => setNeedsSetup(r.needs_admin_setup)).catch(() => {}) }, [role])
  if (user && user.role === role) return <Navigate to={`/${role}`} replace />
  const R = ROLES[role]
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    try {
      const r = await run(() => api(`/auth/login/${role}`, { method: 'POST', body: f, auth: false }).catch((x) => { setErr(x.message); throw x }), undefined, true)
      if (r) { signIn(r.token, r.user); navigate(`/${role}`) }
    } catch {}
  }
  return (
    <div className="authwrap" data-role={role}>
      <form className="authcard" onSubmit={submit}>
        <div className="head"><span style={{ fontSize: 34 }}>{R.icon}</span><div><h1>{R.label} sign in</h1><small>MedShield secure portal</small></div></div>
        {err && <div className="alert err" role="alert">{err}</div>}
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required autoComplete="username" autoFocus /></Field>
        <Field label="Password"><input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required autoComplete="current-password" /></Field>
        <button className="btn block" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {role !== 'admin' && <div className="small">New here? <Link to={`/${role}/register`}>Create a {R.label.toLowerCase()} account</Link></div>}
        {role === 'doctor' && <div className="small muted">Doctor accounts must be verified by an administrator before the portal unlocks.</div>}
        {role === 'admin' && needsSetup && <div className="alert info small">No administrator exists yet. <Link to="/admin/setup">Create the first administrator</Link></div>}
        <OtherPortals role={role} />
      </form>
    </div>
  )
}

const BLOOD = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
export function Register({ role }) {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ role_org_type: 'hospital' })
  const [pw2, setPw2] = useState('')
  const [err, setErr] = useState('')
  const [run, busy] = useAction()
  const R = ROLES[role]
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    if (f.password !== pw2) return setErr('Passwords do not match.')
    const body = { ...f }
    if (role === 'staff') { body.org_type = f.org_type || 'hospital' }
    delete body.role_org_type
    if (body.experience_years !== undefined) body.experience_years = Number(body.experience_years) || 0
    if (body.fee !== undefined) body.fee = Number(body.fee) || 0
    const r = await run(() => api(`/auth/register/${role}`, { method: 'POST', body, auth: false }).catch((x) => { setErr(x.message); throw x }), undefined, true)
    if (r) { signIn(r.token, r.user); navigate(`/${role}`) }
  }
  return (
    <div className="authwrap" data-role={role}>
      <form className="authcard wide" onSubmit={submit}>
        <div className="head"><span style={{ fontSize: 34 }}>{R.icon}</span><div><h1>Create {R.label.toLowerCase()} account</h1><small>MedShield secure portal</small></div></div>
        {role !== 'patient' && <div className="alert warn small">Your name and {role === 'doctor' ? 'medical licence ID' : 'staff / registration ID'} will be checked by an administrator. The portal stays locked until you are verified.</div>}
        {err && <div className="alert err" role="alert">{err}</div>}
        <div className="form">
          <div className="two"><Field label="Full name"><input value={f.name || ''} onChange={set('name')} required minLength={2} /></Field><Field label="Phone"><input value={f.phone || ''} onChange={set('phone')} /></Field></div>
          <Field label="Email"><input type="email" value={f.email || ''} onChange={set('email')} required autoComplete="username" /></Field>
          {role === 'patient' && <>
            <div className="three">
              <Field label="Date of birth"><input type="date" value={f.dob || ''} onChange={set('dob')} max={new Date().toISOString().slice(0, 10)} /></Field>
              <Field label="Gender"><select value={f.gender || ''} onChange={set('gender')}><option value="">–</option><option>Female</option><option>Male</option><option>Other</option></select></Field>
              <Field label="Blood group"><select value={f.blood_group || ''} onChange={set('blood_group')}>{BLOOD.map((b) => <option key={b} value={b}>{b || '–'}</option>)}</select></Field>
            </div>
            <Field label="Address"><input value={f.address || ''} onChange={set('address')} /></Field>
            <Field label="Emergency contact"><input value={f.emergency_contact || ''} onChange={set('emergency_contact')} placeholder="Name and phone" /></Field>
          </>}
          {role === 'doctor' && <>
            <div className="two">
              <Field label="Medical licence / registration ID" hint="Exactly as on your council certificate"><input value={f.license_id || ''} onChange={set('license_id')} required minLength={3} /></Field>
              <Field label="Specialty"><input value={f.specialty || ''} onChange={set('specialty')} required placeholder="e.g. Cardiology" /></Field>
            </div>
            <div className="two"><Field label="Hospital / clinic"><input value={f.hospital || ''} onChange={set('hospital')} /></Field><Field label="Languages spoken"><input value={f.languages || ''} onChange={set('languages')} placeholder="English, Kannada, Hindi" /></Field></div>
            <div className="two"><Field label="Years of experience"><input type="number" min="0" max="70" value={f.experience_years ?? ''} onChange={set('experience_years')} /></Field><Field label="Consultation fee (₹)"><input type="number" min="0" value={f.fee ?? ''} onChange={set('fee')} /></Field></div>
            <Field label="Short bio"><textarea value={f.bio || ''} onChange={set('bio')} maxLength={600} /></Field>
          </>}
          {role === 'staff' && <>
            <div className="two"><Field label="Staff / registration ID"><input value={f.staff_id || ''} onChange={set('staff_id')} required minLength={3} /></Field><Field label="Designation"><input value={f.designation || ''} onChange={set('designation')} placeholder="e.g. Lab technician" /></Field></div>
            <div className="two"><Field label="Hospital / laboratory name"><input value={f.org_name || ''} onChange={set('org_name')} required /></Field>
              <Field label="Type"><select value={f.org_type || 'hospital'} onChange={set('org_type')}><option value="hospital">Hospital</option><option value="laboratory">Laboratory</option><option value="diagnostic centre">Diagnostic centre</option></select></Field></div>
          </>}
          <div className="two">
            <Field label="Password" hint="10+ characters, letters and digits"><input type="password" value={f.password || ''} onChange={set('password')} required minLength={10} autoComplete="new-password" /></Field>
            <Field label="Confirm password"><input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required autoComplete="new-password" /></Field>
          </div>
        </div>
        <button className="btn block" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <div className="small">Already registered? <Link to={`/${role}/login`}>Sign in</Link></div>
        <OtherPortals role={role} />
      </form>
    </div>
  )
}

export function AdminSetup() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState(null)
  const [f, setF] = useState({})
  const [err, setErr] = useState('')
  const [run, busy] = useAction()
  useEffect(() => { api('/auth/setup-status', { auth: false }).then(setState).catch((e) => setErr(e.message)) }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr('')
    const r = await run(() => api('/auth/admin/setup', { method: 'POST', body: f, auth: false }).catch((x) => { setErr(x.message); throw x }), undefined, true)
    if (r) { signIn(r.token, r.user); navigate('/admin') }
  }
  if (state && !state.needs_admin_setup) return <Navigate to="/admin/login" replace />
  return (
    <div className="authwrap" data-role="admin">
      <form className="authcard" onSubmit={submit}>
        <div className="head"><span style={{ fontSize: 34 }}>🛡️</span><div><h1>Create first administrator</h1><small>One-time setup</small></div></div>
        <div className="alert info small">Enter the one-time setup code printed in the server console when MedShield started (also saved in <span className="mono">backend/data/admin_setup_code.txt</span>). This page stops working once an administrator exists.</div>
        {err && <div className="alert err" role="alert">{err}</div>}
        <Field label="Setup code"><input value={f.setup_code || ''} onChange={set('setup_code')} required autoComplete="off" /></Field>
        <Field label="Full name"><input value={f.name || ''} onChange={set('name')} required minLength={2} /></Field>
        <Field label="Email"><input type="email" value={f.email || ''} onChange={set('email')} required autoComplete="username" /></Field>
        <Field label="Password" hint="10+ characters, letters and digits"><input type="password" value={f.password || ''} onChange={set('password')} required minLength={10} autoComplete="new-password" /></Field>
        <button className="btn block" disabled={busy}>Create administrator</button>
        <div className="small"><Link to="/admin/login">Back to administrator sign in</Link></div>
      </form>
    </div>
  )
}
