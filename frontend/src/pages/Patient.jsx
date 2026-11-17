import { useEffect, useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { api } from '../api.js'
import Shell from '../Shell.jsx'
import { Badge, Card, DAYS, Empty, Field, Loading, Modal, Page, Status, Tabs, bytes, fmt, fmtDate, useAction, useLoad } from '../ui.jsx'
import { DocActions, ProfilePage } from './Common.jsx'

const NAV = [['/patient', 'Overview', '🏠'], ['/patient/doctors', 'Find doctors', '🔎'], ['/patient/appointments', 'My appointments', '📅'], ['/patient/vault', 'Medical vault', '🗄️'],
  ['/patient/consents', 'Consent requests', '🤝'], ['/patient/history', 'Access history', '👁️'], ['/patient/profile', 'Profile', '👤']]

export default function PatientApp() {
  return (
    <Shell role="patient" nav={NAV}>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="doctors" element={<FindDoctors />} />
        <Route path="appointments" element={<Appointments />} />
        <Route path="vault" element={<Vault />} />
        <Route path="consents" element={<Consents />} />
        <Route path="history" element={<History />} />
        <Route path="profile" element={<ProfilePage />} />
      </Routes>
    </Shell>
  )
}

function Overview() {
  const a = useLoad(() => api('/appointments'))
  const d = useLoad(() => api('/documents'))
  const c = useLoad(() => api('/consents/incoming'))
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = (a.data || []).filter((x) => ['booked', 'confirmed'].includes(x.status) && x.date >= today).reverse()
  const pending = (c.data || []).filter((x) => x.status === 'pending')
  return (
    <Page title="Welcome back" sub="Your health records stay private until you approve access.">
      <div className="grid3">
        <div className="stat"><b>{upcoming.length}</b><span>Upcoming appointments</span></div>
        <div className="stat"><b>{d.data ? d.data.length : '–'}</b><span>Documents in your vault</span></div>
        <div className="stat"><b>{c.data ? pending.length : '–'}</b><span>Requests waiting for you</span></div>
      </div>
      {pending.length > 0 && <div className="alert warn">You have {pending.length} access request(s) waiting. <Link to="/patient/consents">Review them</Link></div>}
      <Card title="Next appointments" action={<Link className="btn sm" to="/patient/doctors">Book new</Link>}>
        {upcoming.length === 0 ? <Empty>No upcoming appointments.</Empty> : <div className="stack">{upcoming.slice(0, 4).map((x) => <ApptItem key={x.id} a={x} />)}</div>}
      </Card>
    </Page>
  )
}

function ApptItem({ a, onCancel }) {
  return (
    <div className="item">
      <div className="row between"><h4>{a.doctor.name} <span className="muted small">· {a.doctor.specialty}</span></h4><Status s={a.status} /></div>
      <div className="meta"><span>📅 {fmtDate(a.date)} at {a.time}</span>{a.doctor.hospital && <span>🏥 {a.doctor.hospital}</span>}{a.reason && <span>“{a.reason}”</span>}</div>
      {a.note && <div className="small muted">Note: {a.note}</div>}
      {onCancel && ['booked', 'confirmed'].includes(a.status) && <div><button className="btn sm danger ghost" onClick={() => onCancel(a)}>Cancel appointment</button></div>}
    </div>
  )
}

function FindDoctors() {
  const [q, setQ] = useState('')
  const [spec, setSpec] = useState('')
  const specs = useLoad(() => api('/doctors/specialties'))
  const list = useLoad(() => api(`/doctors?q=${encodeURIComponent(q)}&specialty=${encodeURIComponent(spec)}`), [spec])
  const [book, setBook] = useState(null)
  return (
    <Page title="Find a doctor" sub="Only administrator-verified doctors appear here. Search by name, MedShield doctor ID or licence ID.">
      <Card>
        <form className="row" onSubmit={(e) => { e.preventDefault(); list.reload() }}>
          <input style={{ flex: '2 1 240px' }} placeholder="Name, doctor ID (MS-D-…) or licence ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search doctors" />
          <select style={{ flex: '1 1 160px' }} value={spec} onChange={(e) => setSpec(e.target.value)} aria-label="Specialty"><option value="">All specialties</option>{(specs.data || []).map((s) => <option key={s}>{s}</option>)}</select>
          <button className="btn">Search</button>
        </form>
      </Card>
      <Loading loading={list.loading} error={list.error}>
        {list.data && list.data.length === 0 ? <Empty>No verified doctors match your search.</Empty> : (
          <div className="stack">{(list.data || []).map((d) => (
            <div className="item" key={d.id}>
              <div className="row between"><h4>{d.name} <Badge kind="green">✓ verified</Badge></h4>{d.fee ? <b>₹{d.fee}</b> : null}</div>
              <div className="meta"><span>{d.specialty}</span>{d.hospital && <span>🏥 {d.hospital}</span>}{d.experience_years ? <span>{d.experience_years} yrs experience</span> : null}{d.languages && <span>🗣 {d.languages}</span>}</div>
              <div className="meta"><span>Doctor ID: <span className="mono">{d.id}</span></span><span>Licence: <span className="mono">{d.license_id}</span></span></div>
              {d.bio && <div className="small">{d.bio}</div>}
              <div>{d.has_availability ? <button className="btn sm" onClick={() => setBook(d)}>View slots &amp; book</button> : <span className="muted small">No availability published yet.</span>}</div>
            </div>
          ))}</div>
        )}
      </Loading>
      {book && <BookModal doctor={book} onClose={() => setBook(null)} />}
    </Page>
  )
}

function BookModal({ doctor, onClose }) {
  const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
  const [date, setDate] = useState(today.toISOString().slice(0, 10))
  const [slots, setSlots] = useState([])
  const [time, setTime] = useState('')
  const [reason, setReason] = useState('')
  const [done, setDone] = useState(null)
  const [run, busy] = useAction()
  const load = () => api(`/doctors/${doctor.id}/slots?date=${date}`).then((s) => { setSlots(s); setTime('') }).catch(() => setSlots([]))
  useEffect(() => { load() }, [date]) // eslint-disable-line
  const submit = async () => {
    const r = await run(() => api('/appointments', { method: 'POST', body: { doctor_id: doctor.id, date, time, reason } }))
    if (r) setDone(r); else load()
  }
  return (
    <Modal title={`Book with ${doctor.name}`} onClose={onClose}>
      {done ? (
        <div className="stack"><div className="alert ok">Appointment requested for {fmtDate(done.date)} at {done.time}. The doctor will confirm it.</div><button className="btn" onClick={onClose}>Done</button></div>
      ) : (
        <div className="stack">
          <Field label="Date"><input type="date" value={date} min={today.toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} /></Field>
          <div><div className="small muted" style={{ marginBottom: 6 }}>{DAYS[(new Date(date + 'T00:00:00').getDay() + 6) % 7]} – available times</div>
            {slots.length === 0 ? <Empty>The doctor is not available on this day.</Empty> : <div className="slots">{slots.map((s) => <button key={s.time} className={`slot ${time === s.time ? 'on' : ''}`} disabled={!s.available} onClick={() => setTime(s.time)}>{s.time}</button>)}</div>}</div>
          <Field label="Reason for visit"><textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></Field>
          <button className="btn" disabled={!time || busy} onClick={submit}>Confirm booking</button>
        </div>
      )}
    </Modal>
  )
}

function Appointments() {
  const { data, error, loading, reload } = useLoad(() => api('/appointments'))
  const [run] = useAction()
  const [tab, setTab] = useState('upcoming')
  const cancel = (a) => confirm('Cancel this appointment?') && run(async () => { await api(`/appointments/${a.id}/cancel`, { method: 'POST' }); reload() }, 'Appointment cancelled.')
  const today = new Date().toISOString().slice(0, 10)
  const rows = (data || []).filter((a) => (tab === 'upcoming' ? ['booked', 'confirmed'].includes(a.status) && a.date >= today : !(['booked', 'confirmed'].includes(a.status) && a.date >= today)))
  return (
    <Page title="My appointments" action={<Link className="btn" to="/patient/doctors">Book new</Link>}>
      <Tabs tabs={[['upcoming', 'Upcoming'], ['past', 'Past & cancelled']]} value={tab} onChange={setTab} />
      <Loading loading={loading} error={error}>{rows.length === 0 ? <Empty>Nothing here.</Empty> : <div className="stack">{(tab === 'upcoming' ? [...rows].reverse() : rows).map((a) => <ApptItem key={a.id} a={a} onCancel={cancel} />)}</div>}</Loading>
    </Page>
  )
}

function Vault() {
  const docs = useLoad(() => api('/documents'))
  const cats = useLoad(() => api('/documents/categories'))
  const [run, busy] = useAction()
  const [f, setF] = useState({ title: '', category: 'Lab report', notes: '' })
  const [file, setFile] = useState(null)
  const [verified, setVerified] = useState({})
  const upload = async (e) => {
    e.preventDefault()
    const form = new FormData(); Object.entries(f).forEach(([k, v]) => form.append(k, v)); form.append('file', file)
    const r = await run(() => api('/documents', { method: 'POST', form }), 'Encrypted and stored.')
    if (r) { setF({ title: '', category: f.category, notes: '' }); setFile(null); e.target.reset(); docs.reload() }
  }
  const verify = (d) => run(async () => { const r = await api(`/documents/${d.id}/verify`, { method: 'POST' }); setVerified((v) => ({ ...v, [d.id]: r })); docs.reload() })
  const del = (d) => confirm(`Permanently delete “${d.title}”?`) && run(async () => { await api(`/documents/${d.id}`, { method: 'DELETE' }); docs.reload() }, 'Deleted.')
  return (
    <Page title="Medical vault" sub="Files are encrypted before storage. Their SHA-256 fingerprint is checked every time they are opened.">
      <Card title="Upload a document">
        <form className="form" onSubmit={upload}>
          <div className="two"><Field label="Title"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={2} /></Field>
            <Field label="Category"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{(cats.data || []).map((c) => <option key={c}>{c}</option>)}</select></Field></div>
          <Field label="Notes (optional)"><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} maxLength={500} /></Field>
          <Field label="File" hint="PDF, JPG, PNG or TXT · up to 10 MB"><input type="file" accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(e) => setFile(e.target.files[0])} required /></Field>
          <div><button className="btn" disabled={busy || !file}>Encrypt &amp; upload</button></div>
        </form>
      </Card>
      <Card title="Your documents">
        <Loading loading={docs.loading} error={docs.error}>
          {docs.data && docs.data.length === 0 ? <Empty>Your vault is empty.</Empty> : (
            <div className="stack">{(docs.data || []).map((d) => {
              const v = verified[d.id]
              return (
                <div className="item" key={d.id}>
                  <div className="row between"><h4>{d.title}</h4>{d.integrity_ok === false ? <Badge kind="red">integrity failed</Badge> : <Badge kind="green">integrity ok</Badge>}</div>
                  <div className="meta"><span>{d.category}</span><span>{d.filename} · {bytes(d.size)}</span><span>Added {fmt(d.created_at)}</span>{d.uploaded_by && <span>By {d.uploaded_by}</span>}</div>
                  {d.notes && <div className="small muted">{d.notes}</div>}
                  <div className="mono muted">SHA-256: {d.sha256}</div>
                  {v && <div className={`alert ${v.ok ? 'ok' : 'err'} small`}>{v.ok ? `Verified ${fmt(v.checked_at)}: the stored file matches its original fingerprint.` : `TAMPERING DETECTED – ${v.reason || 'the file no longer matches its original fingerprint'}. An administrator was alerted.`}</div>}
                  <div className="row"><DocActions doc={d} /><button className="btn sm ghost" disabled={busy} onClick={() => verify(d)}>Verify integrity</button><button className="btn sm danger ghost" disabled={busy} onClick={() => del(d)}>Delete</button></div>
                </div>
              )
            })}</div>
          )}
        </Loading>
      </Card>
    </Page>
  )
}

function Consents() {
  const { data, error, loading, reload } = useLoad(() => api('/consents/incoming'))
  const docs = useLoad(() => api('/documents'))
  const [run] = useAction()
  const [sel, setSel] = useState(null)
  const pending = (data || []).filter((c) => c.status === 'pending')
  const rest = (data || []).filter((c) => c.status !== 'pending')
  const reject = (c) => run(async () => { await api(`/consents/${c.id}/reject`, { method: 'POST' }); reload() }, 'Request rejected.')
  const revoke = (c) => confirm('Revoke this access now?') && run(async () => { await api(`/consents/${c.id}/revoke`, { method: 'POST' }); reload() }, 'Access revoked.')
  return (
    <Page title="Consent requests" sub="Nobody can see or add to your records without your approval. You choose what is shared and for how long.">
      <Loading loading={loading} error={error}>
        <Card title={`Waiting for your decision (${pending.length})`}>
          {pending.length === 0 ? <Empty>No pending requests.</Empty> : <div className="stack">{pending.map((c) => (
            <div className="item" key={c.id}>
              <div className="row between"><h4>{c.requester.name} <span className="muted small">· {c.requester.role === 'doctor' ? `Dr, ${c.requester.specialty}` : 'Hospital / lab staff'}</span></h4><Badge kind="blue">{c.kind === 'access' ? 'wants to VIEW records' : 'wants to ADD a report'}</Badge></div>
              <div className="meta"><span>🏥 {c.requester.hospital || '–'}</span><span>{c.requester.role === 'doctor' ? 'Licence' : 'Staff ID'}: <span className="mono">{c.requester.license_id}</span></span><span>Asked {fmt(c.created_at)}</span></div>
              <div><b>Purpose:</b> {c.purpose}</div>
              {c.kind === 'access' ? <div className="small muted">Requested: {c.categories.length ? c.categories.join(', ') : 'any category'} · up to {c.duration_hours} h</div> : <div className="small muted">Report: “{c.report_title}” ({c.categories[0]})</div>}
              <div className="row"><button className="btn sm" onClick={() => setSel(c)}>Review &amp; approve…</button><button className="btn sm danger ghost" onClick={() => reject(c)}>Reject</button></div>
            </div>
          ))}</div>}
        </Card>
        <Card title="History">
          {rest.length === 0 ? <Empty>No past requests.</Empty> : <div className="stack">{rest.map((c) => (
            <div className="item" key={c.id}>
              <div className="row between"><h4>{c.requester.name} <span className="muted small">· {c.kind === 'access' ? 'view records' : 'add report'}</span></h4><Status s={c.status} /></div>
              <div className="meta"><span>{c.purpose}</span>{c.expires_at && <span>{c.status === 'approved' ? 'Access until' : 'Ended'} {fmt(c.expires_at)}</span>}</div>
              {c.documents.length > 0 && <div className="chips">{c.documents.map((d) => <span className="chip" key={d.id}>📄 {d.title}</span>)}</div>}
              {c.status === 'approved' && <div><button className="btn sm danger" onClick={() => revoke(c)}>Revoke access now</button></div>}
            </div>
          ))}</div>}
        </Card>
      </Loading>
      {sel && <ApproveModal c={sel} docs={docs.data || []} onClose={() => setSel(null)} done={() => { setSel(null); reload() }} />}
    </Page>
  )
}

function ApproveModal({ c, docs, onClose, done }) {
  const preselect = docs.filter((d) => c.categories.length === 0 || c.categories.includes(d.category)).map((d) => d.id)
  const [ids, setIds] = useState(c.kind === 'access' ? preselect : [])
  const [hours, setHours] = useState(Math.min(c.duration_hours, c.kind === 'access' ? c.duration_hours : 72))
  const [run, busy] = useAction()
  const toggle = (id) => setIds((x) => (x.includes(id) ? x.filter((i) => i !== id) : [...x, id]))
  const go = async () => { const r = await run(() => api(`/consents/${c.id}/approve`, { method: 'POST', body: { document_ids: ids, duration_hours: Number(hours) } }), 'Approved.'); if (r) done() }
  return (
    <Modal title={c.kind === 'access' ? `Share records with ${c.requester.name}` : `Allow ${c.requester.name} to add a report`} onClose={onClose} wide>
      <div className="stack">
        <div className="alert info small">Purpose given: {c.purpose}</div>
        {c.kind === 'access' && <div><b>Choose exactly which documents to share</b>
          {docs.length === 0 ? <Empty>You have no documents to share. Upload some in your vault first, or reject this request.</Empty> :
            docs.map((d) => <label key={d.id} className="check"><input type="checkbox" checked={ids.includes(d.id)} onChange={() => toggle(d.id)} /><span><b>{d.title}</b> <span className="muted small">· {d.category} · {fmt(d.created_at)}</span></span></label>)}</div>}
        <Field label={c.kind === 'access' ? `Access duration (hours, max ${c.duration_hours})` : 'Upload window (hours, max 168). One file only.'}><input type="number" min="1" max={c.kind === 'access' ? c.duration_hours : 168} value={hours} onChange={(e) => setHours(e.target.value)} /></Field>
        <div className="row end"><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn" disabled={busy || (c.kind === 'access' && ids.length === 0)} onClick={go}>Approve</button></div>
      </div>
    </Modal>
  )
}

function History() {
  const { data, error, loading } = useLoad(() => api('/me/history'))
  const label = { 'document.download': 'opened a document', 'document.explain': 'ran a term explanation on a document', 'records.view': 'viewed shared records', 'document.upload': 'uploaded a document', 'consent.request': 'sent you a request', 'consent.approve': 'request approved', 'consent.reject': 'request rejected', 'consent.revoke': 'access revoked', 'consent.withdraw': 'withdrew a request', 'access.denied': 'was BLOCKED from your records', 'integrity.failed': 'integrity check failed', 'document.verify': 'integrity check', 'document.delete': 'document deleted' }
  return (
    <Page title="Access history" sub="Everyone who touched your records, and every attempt that was blocked.">
      <Loading loading={loading} error={error}>
        {data && data.length === 0 ? <Empty>No activity from other people yet.</Empty> : (
          <Card><div className="tablewrap"><table><thead><tr><th>When</th><th>Who</th><th>What</th><th>Result</th></tr></thead><tbody>
            {(data || []).map((h, i) => <tr key={i}><td>{fmt(h.ts)}</td><td>{h.actor}{h.role && <span className="muted"> ({h.role})</span>}</td><td>{label[h.action] || h.action}{h.detail && <div className="muted small">{h.detail}</div>}</td><td><Status s={h.outcome} /></td></tr>)}
          </tbody></table></div></Card>
        )}
      </Loading>
    </Page>
  )
}
