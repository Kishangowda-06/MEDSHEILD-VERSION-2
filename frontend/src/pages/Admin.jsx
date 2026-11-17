import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { api } from '../api.js'
import Shell from '../Shell.jsx'
import { Badge, Card, Empty, Field, Loading, Modal, Page, Status, Tabs, fmt, useAction, useLoad } from '../ui.jsx'
import { ProfilePage } from './Common.jsx'

const NAV = [['/admin', 'Overview', '🏠'], ['/admin/verifications', 'Verifications', '✅'], ['/admin/users', 'Users', '👥'], ['/admin/alerts', 'Security alerts', '🚨'],
  ['/admin/audit', 'Audit log', '📜'], ['/admin/admins', 'Administrators', '🛡️'], ['/admin/profile', 'Profile', '👤']]

export default function AdminApp() {
  return (
    <Shell role="admin" nav={NAV}>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="verifications" element={<Verifications />} />
        <Route path="users" element={<Users />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="audit" element={<Audit />} />
        <Route path="admins" element={<Admins />} />
        <Route path="profile" element={<ProfilePage />} />
      </Routes>
    </Shell>
  )
}

function Overview() {
  const { data, error, loading } = useLoad(() => api('/admin/stats'))
  const u = (data && data.users) || {}
  return (
    <Page title="Administrator overview" sub="Administrators verify professionals and monitor security. They cannot open patients' medical documents.">
      <Loading loading={loading} error={error}>{data && <>
        <div className="grid3">
          <div className="stat"><b>{data.pending_verifications}</b><span>Awaiting verification</span></div>
          <div className="stat"><b>{data.open_alerts}</b><span>Open security alerts</span></div>
          <div className="stat"><b>{data.denied_24h}</b><span>Blocked attempts (24 h)</span></div>
          <div className="stat"><b>{u.patient || 0}</b><span>Patients</span></div>
          <div className="stat"><b>{u.doctor || 0}</b><span>Doctors</span></div>
          <div className="stat"><b>{u.staff || 0}</b><span>Hospital / lab staff</span></div>
          <div className="stat"><b>{data.documents}</b><span>Encrypted documents</span></div>
          <div className="stat"><b>{data.pending_consents}</b><span>Pending consents</span></div>
          <div className="stat"><b>{data.appointments_upcoming}</b><span>Open appointments</span></div>
        </div></>}</Loading>
    </Page>
  )
}

function Verifications() {
  const [tab, setTab] = useState('pending')
  const { data, error, loading, reload } = useLoad(() => api(`/admin/verifications?status=${tab}`), [tab])
  const [target, setTarget] = useState(null)
  return (
    <Page title="Verify doctors and hospital staff" sub="Check the name and licence / staff ID against the official register before approving. Unverified professionals cannot use their portal and are hidden from patients.">
      <Tabs tabs={[['pending', 'Pending'], ['active', 'Approved'], ['rejected', 'Rejected'], ['all', 'All']]} value={tab} onChange={setTab} />
      <Loading loading={loading} error={error}>{data && data.length === 0 ? <Empty>Nothing in this list.</Empty> : <div className="stack">{(data || []).map((u) => (
        <div className="item" key={u.id}>
          <div className="row between"><h4>{u.name} <span className="muted small">· {u.role === 'doctor' ? 'Doctor' : 'Hospital / lab staff'}</span></h4><Status s={u.status} /></div>
          <dl className="kv">
            <dt>MedShield ID</dt><dd className="mono">{u.public_id}</dd>
            <dt>{u.role === 'doctor' ? 'Licence ID' : 'Staff ID'}</dt><dd className="mono"><b>{u.reg_id}</b></dd>
            {u.specialty && <><dt>Specialty</dt><dd>{u.specialty}</dd></>}
            <dt>{u.role === 'doctor' ? 'Hospital' : 'Organisation'}</dt><dd>{u.hospital || '–'}{u.profile.org_type ? ` (${u.profile.org_type})` : ''}</dd>
            <dt>Email / phone</dt><dd>{u.email} {u.phone && `· ${u.phone}`}</dd>
            {u.profile.experience_years ? <><dt>Experience</dt><dd>{u.profile.experience_years} years</dd></> : null}
            {u.profile.designation ? <><dt>Designation</dt><dd>{u.profile.designation}</dd></> : null}
            <dt>Registered</dt><dd>{fmt(u.created_at)}</dd>
            {u.status_note && <><dt>Note</dt><dd>{u.status_note}</dd></>}
          </dl>
          {u.status !== 'active' && u.status !== 'suspended' && <div className="row"><button className="btn sm" onClick={() => setTarget({ u, decision: 'approve' })}>Approve</button>{u.status === 'pending' && <button className="btn sm danger ghost" onClick={() => setTarget({ u, decision: 'reject' })}>Reject…</button>}</div>}
          {u.status === 'active' && <div><button className="btn sm danger ghost" onClick={() => setTarget({ u, decision: 'reject' })}>Revoke verification…</button></div>}
        </div>))}</div>}</Loading>
      {target && <DecideModal {...target} onClose={() => setTarget(null)} done={() => { setTarget(null); reload() }} />}
    </Page>
  )
}

function DecideModal({ u, decision, onClose, done }) {
  const [note, setNote] = useState('')
  const [run, busy] = useAction()
  const go = async () => { const r = await run(() => api(`/admin/users/${u.id}/verify`, { method: 'POST', body: { decision, note } }), decision === 'approve' ? 'Verified.' : 'Rejected.'); if (r) done() }
  return (
    <Modal title={`${decision === 'approve' ? 'Approve' : 'Reject'} ${u.name}`} onClose={onClose}>
      <div className="stack">
        <div className="alert info small">{u.role === 'doctor' ? 'Licence' : 'Staff'} ID: <b className="mono">{u.reg_id}</b> · {u.hospital || 'no organisation given'}</div>
        <Field label={decision === 'approve' ? 'Note (optional)' : 'Reason (required, shown to the applicant)'}><textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></Field>
        <div className="row end"><button className="btn ghost" onClick={onClose}>Cancel</button><button className={`btn ${decision === 'reject' ? 'danger' : ''}`} disabled={busy || (decision === 'reject' && !note.trim())} onClick={go}>{decision === 'approve' ? 'Approve & verify' : 'Reject'}</button></div>
      </div>
    </Modal>
  )
}

function Users() {
  const [q, setQ] = useState('')
  const [role, setRole] = useState('')
  const { data, error, loading, reload } = useLoad(() => api(`/admin/users?q=${encodeURIComponent(q)}&role=${role}`), [role])
  const [run] = useAction()
  const toggle = (u) => run(async () => { await api(`/admin/users/${u.id}/${u.status === 'suspended' ? 'reinstate' : 'suspend'}`, { method: 'POST' }); reload() }, u.status === 'suspended' ? 'Reinstated.' : 'Suspended – their sessions were ended.')
  return (
    <Page title="Users">
      <Card><form className="row" onSubmit={(e) => { e.preventDefault(); reload() }}>
        <input style={{ flex: '2 1 220px' }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, MedShield ID or licence ID" />
        <select style={{ flex: '1 1 140px' }} value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option><option value="patient">Patients</option><option value="doctor">Doctors</option><option value="staff">Staff</option><option value="admin">Admins</option></select>
        <button className="btn">Search</button></form></Card>
      <Loading loading={loading} error={error}><Card><div className="tablewrap"><table><thead><tr><th>Name</th><th>Role</th><th>IDs</th><th>Status</th><th>Last sign-in</th><th /></tr></thead><tbody>
        {(data || []).map((u) => <tr key={u.id}><td><b>{u.name}</b><div className="muted small">{u.email}</div></td><td>{u.role}</td><td className="mono">{u.public_id}{u.reg_id && <div>{u.reg_id}</div>}</td><td><Status s={u.status} /></td><td>{fmt(u.last_login)}</td>
          <td>{u.role !== 'admin' && <button className={`btn sm ${u.status === 'suspended' ? '' : 'danger ghost'}`} onClick={() => toggle(u)}>{u.status === 'suspended' ? 'Reinstate' : 'Suspend'}</button>}</td></tr>)}
      </tbody></table></div></Card></Loading>
    </Page>
  )
}

function Alerts() {
  const [tab, setTab] = useState('open')
  const { data, error, loading, reload } = useLoad(() => api(`/admin/alerts?status=${tab}`), [tab])
  const [run, busy] = useAction()
  const [ev, setEv] = useState(null)
  const [sim, setSim] = useState(null)
  const review = (a) => run(async () => { await api(`/admin/alerts/${a.id}/review`, { method: 'POST' }); reload() }, 'Marked reviewed.')
  const evaluate = () => run(async () => setEv(await api('/admin/ai/evaluation')))
  const simulate = () => run(async () => { setSim(await api('/admin/ai/simulate', { method: 'POST' })); reload() })
  return (
    <Page title="Security alerts" sub="Raised by the Isolation Forest model when access patterns look unusual. An alert is a prompt for human review – it does not prove misuse and never blocks anyone by itself.">
      <Card title="Model tools" action={<span className="row"><button className="btn sm ghost" disabled={busy} onClick={evaluate}>Evaluate model</button><button className="btn sm ghost" disabled={busy} onClick={simulate}>Run synthetic test scenarios</button></span>}>
        <p className="small muted" style={{ margin: 0 }}>The model starts from a synthetic baseline of normal behaviour. Simulated alerts are labelled “simulation” and use no real data.</p>
        {ev && <div className="stack" style={{ marginTop: 12 }}>
          <div className="row"><Badge kind="blue">precision {ev.precision}</Badge><Badge kind="blue">recall {ev.recall}</Badge></div>
          <div className="tablewrap"><table><thead><tr><th>Scenario</th><th>Cases</th><th>Flagged</th><th>Rate</th></tr></thead><tbody>{Object.entries(ev.scenarios).map(([k, v]) => <tr key={k}><td>{k.replace(/_/g, ' ')}</td><td>{v.n}</td><td>{v.flagged}</td><td>{(v.rate * 100).toFixed(0)}%</td></tr>)}</tbody></table></div>
          <div className="alert warn small">{ev.note}</div></div>}
        {sim && <div className="tablewrap" style={{ marginTop: 12 }}><table><thead><tr><th>Scenario</th><th>Accesses/h</th><th>Patients</th><th>Denied</th><th>Off-hours</th><th>MB</th><th>Model</th></tr></thead><tbody>{sim.map((s) => <tr key={s.scenario}><td>{s.scenario.replace(/_/g, ' ')}</td><td>{s.features.accesses_1h}</td><td>{s.features.distinct_patients_1h}</td><td>{s.features.denied_1h}</td><td>{s.features.off_hours ? 'yes' : 'no'}</td><td>{s.features.mb_1h.toFixed(1)}</td><td>{s.flagged ? <Badge kind="red">flagged</Badge> : <Badge kind="green">normal</Badge>}</td></tr>)}</tbody></table></div>}
      </Card>
      <Tabs tabs={[['open', 'Open'], ['reviewed', 'Reviewed'], ['all', 'All']]} value={tab} onChange={setTab} />
      <Loading loading={loading} error={error}>{data && data.length === 0 ? <Empty>No alerts.</Empty> : <div className="stack">{(data || []).map((a) => (
        <div className="item" key={a.id}>
          <div className="row between"><h4>{a.user}</h4><span className="row"><Status s={a.severity} /><Badge>{a.source.replace('_', ' ')}</Badge><Status s={a.status} /></span></div>
          <ul style={{ margin: 0, paddingLeft: 20 }}>{a.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
          <div className="meta"><span>{fmt(a.ts)}</span><span>anomaly score {a.score}</span></div>
          {a.status === 'open' && <div><button className="btn sm" onClick={() => review(a)}>Mark reviewed</button></div>}
        </div>))}</div>}</Loading>
    </Page>
  )
}

function Audit() {
  const [outcome, setOutcome] = useState('')
  const [action, setAction] = useState('')
  const { data, error, loading, reload } = useLoad(() => api(`/admin/audit?limit=200&outcome=${outcome}&action=${encodeURIComponent(action)}`), [outcome])
  const [chain, setChain] = useState(null)
  const [run, busy] = useAction()
  return (
    <Page title="Audit log" sub="Every important action is recorded in a hash chain, so edits to history can be detected.">
      <Card><div className="row between"><form className="row" onSubmit={(e) => { e.preventDefault(); reload() }}>
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)} style={{ width: 150 }}><option value="">All outcomes</option><option value="success">Success</option><option value="denied">Denied</option></select>
        <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Action prefix, e.g. document" style={{ width: 220 }} /><button className="btn sm">Filter</button></form>
        <button className="btn sm ghost" disabled={busy} onClick={() => run(async () => setChain(await api('/admin/audit/verify')))}>Verify chain integrity</button></div>
        {chain && <div className={`alert ${chain.ok ? 'ok' : 'err'}`} style={{ marginTop: 12 }}>{chain.ok ? `Chain intact – ${chain.checked} entries verified.` : `TAMPERING DETECTED at entry #${chain.broken_at} (${chain.checked} entries were fine before it).`}</div>}</Card>
      <Loading loading={loading} error={error}><Card><div className="tablewrap"><table><thead><tr><th>#</th><th>Time</th><th>Actor</th><th>Action</th><th>Patient</th><th>Detail</th><th>Result</th><th>IP</th></tr></thead><tbody>
        {(data || []).map((r) => <tr key={r.id}><td>{r.id}</td><td>{fmt(r.ts)}</td><td>{r.actor}<div className="muted small">{r.role}</div></td><td>{r.action}</td><td className="mono">{r.patient}</td><td>{r.target} {r.detail}</td><td><Status s={r.outcome} /></td><td className="mono">{r.ip}</td></tr>)}
      </tbody></table></div></Card></Loading>
    </Page>
  )
}

function Admins() {
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' })
  const [run, busy] = useAction()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => { e.preventDefault(); const r = await run(() => api('/admin/admins', { method: 'POST', body: f }), 'Administrator created.'); if (r) setF({ name: '', email: '', phone: '', password: '' }) }
  return (
    <Page title="Administrators" sub="Add another administrator. Only existing administrators can do this.">
      <Card><form className="form" onSubmit={submit}>
        <div className="two"><Field label="Full name"><input value={f.name} onChange={set('name')} required minLength={2} /></Field><Field label="Phone"><input value={f.phone} onChange={set('phone')} /></Field></div>
        <div className="two"><Field label="Email"><input type="email" value={f.email} onChange={set('email')} required /></Field><Field label="Temporary password" hint="10+ characters, letters and digits"><input type="password" value={f.password} onChange={set('password')} required minLength={10} autoComplete="new-password" /></Field></div>
        <div><button className="btn" disabled={busy}>Create administrator</button></div></form></Card>
    </Page>
  )
}
