import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

export const fmt = (iso) => (iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '–')
export const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : '–')
export const bytes = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB')
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((msg, kind = 'ok') => {
    const id = Math.random()
    setItems((x) => [...x, { id, msg, kind }])
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), kind === 'err' ? 7000 : 3500)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}
      </div>
    </ToastCtx.Provider>
  )
}

// Run an async action with a busy flag and error toast.
export function useAction() {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const run = async (fn, okMsg, quiet = false) => {
    setBusy(true)
    try { const r = await fn(); if (okMsg) toast(okMsg); return r }
    catch (e) { if (!quiet) toast(e.message, 'err') }
    finally { setBusy(false) }
  }
  return [run, busy]
}

// Load data on mount / when deps change.
export function useLoad(fn, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const fnRef = useRef(fn); fnRef.current = fn
  const reload = useCallback(async () => {
    setLoading(true)
    try { setData(await fnRef.current()); setError('') } catch (e) { setError(e.message) }
    setLoading(false)
  }, [])
  useEffect(() => { reload() }, deps) // eslint-disable-line
  return { data, error, loading, reload, setData }
}

export const Card = ({ title, action, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || action) && <header className="card-h"><h3>{title}</h3>{action}</header>}
    {children}
  </section>
)
export const Page = ({ title, sub, children, action }) => (
  <div className="page">
    <div className="page-h"><div><h1>{title}</h1>{sub && <p className="muted">{sub}</p>}</div>{action}</div>
    {children}
  </div>
)
export const Field = ({ label, hint, children }) => (
  <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
)
export const Badge = ({ kind = 'gray', children }) => <span className={`badge ${kind}`}>{children}</span>
const STATUS_KIND = { active: 'green', approved: 'green', confirmed: 'green', completed: 'blue', verified: 'green', pending: 'amber', booked: 'amber',
  rejected: 'red', declined: 'red', cancelled: 'gray', revoked: 'red', expired: 'gray', suspended: 'red', high: 'red', medium: 'amber', low: 'blue',
  open: 'red', reviewed: 'gray', success: 'green', denied: 'red' }
export const Status = ({ s }) => <Badge kind={STATUS_KIND[s] || 'gray'}>{s}</Badge>
export const Empty = ({ children }) => <div className="empty">{children}</div>
export const Loading = ({ error, loading, children }) => error ? <div className="alert err">{error}</div> : loading ? <div className="muted pad">Loading…</div> : children
export const Spinner = () => <span className="spin" />

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close">✕</button></header>
        <div className="modal-b">{children}</div>
      </div>
    </div>
  )
}

export function Tabs({ tabs, value, onChange }) {
  return <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>
}

export const Logo = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true"><path d="M32 4 8 14v16c0 14 10 26 24 30 14-4 24-16 24-30V14z" fill="currentColor"/><path d="M28 20h8v8h8v8h-8v8h-8v-8h-8v-8h8z" fill="#fff"/></svg>
)
