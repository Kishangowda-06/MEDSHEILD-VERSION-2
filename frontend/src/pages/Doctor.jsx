import { useState } from 'react'
import { Link, Route, Routes } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Shell, { PendingGate } from '../Shell.jsx'
import { Badge, Card, DAYS, Empty, Field, Loading, Page, Status, Tabs, fmt, fmtDate, useAction, useLoad } from '../ui.jsx'
import { DocActions, ProfilePage } from './Common.jsx'

const NAV = [['/doctor', 'Overview', '🏠'], ['/doctor/appointments', 'Appointments', '📅'], ['/doctor/availability', 'Availability', '🕘'],
  ['/doctor/request', 'Request records', '📨'], ['/doctor/shared', 'Shared with me', '📂'], ['/doctor/profile', 'Profile', '👤']]

export default function DoctorApp() {
  const { user } = useAuth()
  if (user.status !== 'active') return <Shell role="doctor" nav={[]}><PendingGate user={user} /></Shell>
  return (
    <Shell role="doctor" nav={NAV}>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="appointments" element={<Appointments />} />
        <Route path="availability" element={<Availability />} />
        <Route path="request" element={<RequestRecords />} />
        <Route path="shared" element={<Shared />} />
        <Route path="profile" element={<ProfilePage />} />
      </Routes>
    </Shell>
  )
}

function Overview() {
  const { user } = useAuth()
  const a = useLoad(() => api('/appointments'))
  const s = useLoad(() => api('/shared'))
  const today = new Date().toISOString().slice(0, 10)
  const todays = (a.data || []).filter((x) => x.date === today && ['booked', 'confirmed'].includes(x.status))
  const waiting = (a.data || []).filter((x) => x.status === 'booked')
  return (
    <Page title={`Welcome, ${user.name}`} sub={`${user.specialty}${user.hospital ? ' · ' + user.hospital : ''}`}>
      <div className="grid3">
        <div className="stat"><b>{todays.length}</b><span>Appointments today</span></div>
        <div className="stat"><b>{waiting.length}</b><span>Awaiting your confirmation</span></div>
        <div className="stat"><b>{s.data ? s.data.length : '–'}</b><span>Patients who shared records</span></div>
      </div>
      <Card title="Today"><Loading loading={a.loading} error={a.error}>{todays.length === 0 ? <Empty>No appointments today.</Empty> : <div className="stack">{todays.map((x) => <div className="item" key={x.id}><div className="row between"><h4>{x.time} · {x.patient.name}</h4><Status s={x.status} /></div><div className="meta"><span>{x.reason || 'No reason given'}</span></div></div>)}</div>}</Loading></Card>
      {!(user.availability && user.availability.windows && user.availability.windows.length) && <div className="alert warn">You have not published availability yet, so patients cannot book you. <Link to="/doctor/availability">Set it now</Link></div>}
    </Page>
  )
}

function Appointments() {
  const { data, error, loading, reload } = useLoad(() => api('/appointments'))
  const [run] = useAction()
  const [tab, setTab] = useState('open')
  const act = (a, status) => run(async () => { await api(`/appointments/${a.id}/status`, { method: 'POST', body: { status } }); reload() }, `Marked ${status}.`)
  const cancel = (a) => confirm('Cancel this appointment?') && run(async () => { await api(`/appointments/${a.id}/cancel`, { method: 'POST' }); reload() }, 'Cancelled.')
  const open = (data || []).filter((a) => ['booked', 'confirmed'].includes(a.status)).reverse()
  const rows = tab === 'open' ? open : (data || []).filter((a) => !['booked', 'confirmed'].includes(a.status))
  return (
    <Page title="Appointments">
      <Tabs tabs={[['open', `Open (${open.length})`], ['past', 'Completed & cancelled']]} value={tab} onChange={setTab} />
      <Loading loading={loading} error={error}>{rows.length === 0 ? <Empty>Nothing here.</Empty> : <div className="stack">{rows.map((a) => (
        <div className="item" key={a.id}>
          <div className="row between"><h4>{fmtDate(a.date)} · {a.time}</h4><Status s={a.status} /></div>
          <div className="meta"><span>👤 {a.patient.name} <span className="mono">({a.patient.id})</span></span>{a.reason && <span>“{a.reason}”</span>}</div>
          {['booked', 'confirmed'].includes(a.status) && <div className="row">
            {a.status === 'booked' && <button className="btn sm" onClick={() => act(a, 'confirmed')}>Confirm</button>}
            {a.status === 'booked' && <button className="btn sm danger ghost" onClick={() => act(a, 'declined')}>Decline</button>}
            {a.status === 'confirmed' && <button className="btn sm" onClick={() => act(a, 'completed')}>Mark completed</button>}
            <button className="btn sm danger ghost" onClick={() => cancel(a)}>Cancel</button></div>}
        </div>))}</div>}</Loading>
    </Page>
  )
}

function Availability() {
  const { user, refresh } = useAuth()
  const av = user.availability || {}
  const [step, setStep] = useState(av.slot_minutes || 20)
  const [wins, setWins] = useState(av.windows && av.windows.length ? av.windows : [{ day: 0, start: '09:00', end: '13:00' }])
  const [run, busy] = useAction()
  const upd = (i, k, v) => setWins(wins.map((w, j) => (j === i ? { ...w, [k]: k === 'day' ? Number(v) : v } : w)))
  const save = () => run(async () => { await api('/me/availability', { method: 'PUT', body: { slot_minutes: Number(step), windows: wins } }); await refresh() }, 'Availability saved. Patients can now book these slots.')
  return (
    <Page title="Availability" sub="Weekly time windows in which patients can book you. Windows on the same day must not overlap.">
      <Card>
        <div className="stack">
          <Field label="Appointment length"><select value={step} onChange={(e) => setStep(e.target.value)} style={{ maxWidth: 200 }}>{[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></Field>
          {wins.map((w, i) => (
            <div className="row" key={i}>
              <select style={{ width: 150 }} value={w.day} onChange={(e) => upd(i, 'day', e.target.value)} aria-label="Day">{DAYS.map((d, k) => <option key={d} value={k}>{d}</option>)}</select>
              <input type="time" style={{ width: 130 }} value={w.start} onChange={(e) => upd(i, 'start', e.target.value)} aria-label="Start" />
              <span>to</span>
              <input type="time" style={{ width: 130 }} value={w.end} onChange={(e) => upd(i, 'end', e.target.value)} aria-label="End" />
              <button className="btn sm danger ghost" onClick={() => setWins(wins.filter((_, j) => j !== i))}>Remove</button>
            </div>
          ))}
          <div className="row"><button className="btn ghost" onClick={() => setWins([...wins, { day: 0, start: '09:00', end: '13:00' }])}>+ Add window</button><button className="btn" disabled={busy} onClick={save}>Save availability</button></div>
        </div>
      </Card>
    </Page>
  )
}

const CATS = ['Lab report', 'Prescription', 'Imaging / Scan', 'Discharge summary', 'Medical history', 'Vaccination', 'Insurance', 'Other']
function RequestRecords() {
  const mine = useLoad(() => api('/consents/mine'))
  const [f, setF] = useState({ patient_id: '', patient_name: '', purpose: '', duration_hours: 24, categories: [] })
  const [run, busy] = useAction()
  const toggle = (c) => setF({ ...f, categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] })
  const submit = async (e) => {
    e.preventDefault()
    const r = await run(() => api('/consents/access', { method: 'POST', body: { ...f, duration_hours: Number(f.duration_hours) } }), 'Request sent. The patient will be asked to approve.')
    if (r) { setF({ ...f, patient_id: '', patient_name: '', purpose: '' }); mine.reload() }
  }
  const withdraw = (c) => run(async () => { await api(`/consents/${c.id}/withdraw`, { method: 'POST' }); mine.reload() }, 'Withdrawn.')
  const rows = (mine.data || []).filter((c) => c.kind === 'access')
  return (
    <Page title="Request patient records" sub="You can only see what the patient chooses to share, for the time they allow.">
      <Card title="New request">
        <form className="form" onSubmit={submit}>
          <div className="two">
            <Field label="Patient MedShield ID" hint="Ask the patient for it (looks like MS-P-XXXXXXXX)"><input value={f.patient_id} onChange={(e) => setF({ ...f, patient_id: e.target.value })} required placeholder="MS-P-…" /></Field>
            <Field label="Patient full name" hint="Must match the ID"><input value={f.patient_name} onChange={(e) => setF({ ...f, patient_name: e.target.value })} required /></Field>
          </div>
          <div><div className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Kinds of records needed (optional)</div><div className="chips">{CATS.map((c) => <button type="button" key={c} className={`chip ${f.categories.includes(c) ? 'on' : ''}`} onClick={() => toggle(c)}>{c}</button>)}</div></div>
          <Field label="Purpose"><input value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} required minLength={5} maxLength={300} placeholder="e.g. Review previous blood tests before consultation" /></Field>
          <Field label="Access needed for (hours)"><input type="number" min="1" max="720" value={f.duration_hours} onChange={(e) => setF({ ...f, duration_hours: e.target.value })} style={{ maxWidth: 160 }} /></Field>
          <div><button className="btn" disabled={busy}>Send request</button></div>
        </form>
      </Card>
      <Card title="My requests">
        <Loading loading={mine.loading} error={mine.error}>{rows.length === 0 ? <Empty>No requests yet.</Empty> : <div className="stack">{rows.map((c) => (
          <div className="item" key={c.id}><div className="row between"><h4>{c.patient.name} <span className="mono muted">{c.patient.id}</span></h4><Status s={c.status} /></div>
            <div className="meta"><span>{c.purpose}</span><span>Sent {fmt(c.created_at)}</span>{c.expires_at && <span>Until {fmt(c.expires_at)}</span>}</div>
            {c.status === 'pending' && <div><button className="btn sm danger ghost" onClick={() => withdraw(c)}>Withdraw</button></div>}
            {c.status === 'approved' && <div><Link className="btn sm" to="/doctor/shared">Open shared records</Link></div>}</div>))}</div>}</Loading>
      </Card>
    </Page>
  )
}

function Shared() {
  const { data, error, loading } = useLoad(() => api('/shared'))
  return (
    <Page title="Shared with me" sub="Records patients have approved for you. Access ends automatically when the time is up or the patient revokes it. Every opening is logged.">
      <Loading loading={loading} error={error}>{data && data.length === 0 ? <Empty>No active shares. Send a request from “Request records”.</Empty> : <div className="stack">{(data || []).map((c) => (
        <Card key={c.id} title={`${c.patient.name} (${c.patient.id})`} action={<Badge kind="amber">until {fmt(c.expires_at)}</Badge>}>
          <div className="small muted" style={{ marginBottom: 10 }}>Purpose: {c.purpose}</div>
          <div className="stack">{c.documents.map((d) => <div className="item" key={d.id}><h4>{d.title}</h4><div className="meta"><span>{d.category}</span></div><DocActions doc={{ ...d, filename: d.title }} /></div>)}</div>
        </Card>))}</div>}</Loading>
    </Page>
  )
}
