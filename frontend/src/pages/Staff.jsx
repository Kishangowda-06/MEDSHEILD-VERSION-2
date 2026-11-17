import { useState } from 'react'
import { Route, Routes, useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Shell, { PendingGate } from '../Shell.jsx'
import { Card, Empty, Field, Loading, Page, Status, fmt, useAction, useLoad } from '../ui.jsx'
import { ProfilePage } from './Common.jsx'

const NAV = [['/staff', 'Submit a report', '📤'], ['/staff/requests', 'My requests', '📋'], ['/staff/profile', 'Profile', '👤']]
const CATS = ['Lab report', 'Prescription', 'Imaging / Scan', 'Discharge summary', 'Medical history', 'Vaccination', 'Insurance', 'Other']

export default function StaffApp() {
  const { user } = useAuth()
  if (user.status !== 'active') return <Shell role="staff" nav={[]}><PendingGate user={user} /></Shell>
  return (
    <Shell role="staff" nav={NAV}>
      <Routes><Route index element={<Submit />} /><Route path="requests" element={<Requests />} /><Route path="profile" element={<ProfilePage />} /></Routes>
    </Shell>
  )
}

function Submit() {
  const navigate = useNavigate()
  const [f, setF] = useState({ patient_id: '', patient_name: '', title: '', category: 'Lab report', purpose: '' })
  const [run, busy] = useAction()
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    const r = await run(() => api('/consents/upload', { method: 'POST', body: f }), 'Request sent to the patient.')
    if (r) navigate('/staff/requests')
  }
  return (
    <Page title="Submit a medical report" sub="You can upload a report to a patient's vault only after the patient approves your request. Each approval allows a single upload.">
      <Card>
        <form className="form" onSubmit={submit}>
          <div className="two">
            <Field label="Patient MedShield ID" hint="The patient shares this with you (MS-P-XXXXXXXX)"><input value={f.patient_id} onChange={set('patient_id')} required placeholder="MS-P-…" /></Field>
            <Field label="Patient full name" hint="Must match the ID"><input value={f.patient_name} onChange={set('patient_name')} required /></Field>
          </div>
          <div className="two"><Field label="Report title"><input value={f.title} onChange={set('title')} required minLength={3} placeholder="e.g. Complete blood count – 14 Nov" /></Field>
            <Field label="Category"><select value={f.category} onChange={set('category')}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></Field></div>
          <Field label="Purpose"><input value={f.purpose} onChange={set('purpose')} required minLength={5} maxLength={300} placeholder="e.g. Deliver lab results for tests ordered by Dr Iyer" /></Field>
          <div><button className="btn" disabled={busy}>Send request to patient</button></div>
        </form>
      </Card>
    </Page>
  )
}

function Requests() {
  const { data, error, loading, reload } = useLoad(() => api('/consents/mine'))
  const [run, busy] = useAction()
  const upload = (c, file) => {
    if (!file) return
    const form = new FormData(); form.append('file', file)
    run(async () => { await api(`/consents/${c.id}/upload`, { method: 'POST', form }); reload() }, 'Report uploaded to the patient’s vault.')
  }
  const withdraw = (c) => run(async () => { await api(`/consents/${c.id}/withdraw`, { method: 'POST' }); reload() }, 'Withdrawn.')
  return (
    <Page title="My requests">
      <Loading loading={loading} error={error}>{data && data.length === 0 ? <Empty>No requests yet.</Empty> : <div className="stack">{(data || []).map((c) => (
        <div className="item" key={c.id}>
          <div className="row between"><h4>{c.report_title} <span className="muted small">→ {c.patient.name} ({c.patient.id})</span></h4><Status s={c.status} /></div>
          <div className="meta"><span>{c.categories[0]}</span><span>{c.purpose}</span><span>Sent {fmt(c.created_at)}</span>{c.expires_at && <span>Upload window until {fmt(c.expires_at)}</span>}</div>
          {c.status === 'pending' && <div><button className="btn sm danger ghost" onClick={() => withdraw(c)}>Withdraw</button></div>}
          {c.status === 'approved' && <Field label="Patient approved – choose the report file (PDF, JPG, PNG, TXT)"><input type="file" disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.txt" onChange={(e) => upload(c, e.target.files[0])} /></Field>}
          {c.status === 'completed' && <div className="alert ok small">Report delivered.</div>}
        </div>))}</div>}</Loading>
    </Page>
  )
}
