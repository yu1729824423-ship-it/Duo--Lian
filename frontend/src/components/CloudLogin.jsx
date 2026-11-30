// Email and password for the hosted web build. The self-hosted app keeps passkeys; this screen
// is only mounted when the Supabase URL is baked into the build (lib/supabase-client.js).
import { useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { t } from '../lib/i18n.js'
import { chooseCloudAgain, cloudReset, cloudSignIn, cloudSignOut, cloudSignUp, cloudSyncStatus, cloudUpdatePassword, subscribeCloudSync } from '../lib/cloud-account.jsx'
import { cloudStatusKey } from '../lib/cloud-sync.js'
import { useSyncExternalStore } from 'react'
import BrandLogo from './BrandLogo.jsx'
import { Button } from './ui.jsx'

export function openNewPassword() {
  useUI.getState().openSheet(close => <NewPassword close={close} />, { kind: 'center' })
}

function NewPassword({ close }) {
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (password.length < 6) { setErr(t('Use at least 6 characters.')); return }
    setBusy(true)
    const r = await cloudUpdatePassword(password)
    setBusy(false)
    if (r.error) { setErr(r.error); return }
    close()
    useUI.getState().toast(t('Password updated'))
  }
  return <>
    <h3>{t('Choose a new password')}</h3>
    {err && <div className="card small" role="alert" style={{ textAlign: 'start', marginBottom: 12, color: 'var(--red)' }}>{err}</div>}
    <input className="input" type="password" autoComplete="new-password" placeholder={t('Password')} value={password} onChange={e => setPassword(e.target.value)} />
    <div style={{ height: 12 }} />
    <Button variant="primary" onClick={go} disabled={busy}>{t('Save password')}</Button>
  </>
}

export function CloudStatus() {
  const status = useSyncExternalStore(subscribeCloudSync, cloudSyncStatus, cloudSyncStatus)
  const user = useStore(s => s.cloudUser)
  if (!user) return null
  return <div className="conn-bar ok" data-cloud-sync={status}>
    <div className="conn-row" role="status">
      <div className="conn"><span className="conn-t">{t(cloudStatusKey(status))} · {user.email}</span></div>
    </div>
  </div>
}

export function CloudAccountRows() {
  const user = useStore(s => s.cloudUser)
  const status = useSyncExternalStore(subscribeCloudSync, cloudSyncStatus, cloudSyncStatus)
  const signIn = () => useUI.getState().openSheet(close => <CloudForm close={close} />)
  if (!user) return <>
    <div className="row" style={{ padding: '4px 2px 12px' }}>
      <Button variant="primary" icon="key" onClick={signIn}>{t('Sign in')}</Button>
    </div>
    <p className="sect-f">{t('Guest mode: your data lives only in this browser.')}</p>
  </>
  return <>
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="tt">{user.email}</div>
      <div className="ss" data-cloud-sync={status}>{t(cloudStatusKey(status))}</div>
    </div>
    {status === 'held' && <Button onClick={() => chooseCloudAgain()}>{t('Choose which copy to keep')}</Button>}
    <div style={{ height: 8 }} />
    <Button variant="ghost" onClick={() => cloudSignOut()}>{t('Sign out')}</Button>
  </>
}

function CloudForm({ close, embedded = false }) {
  const setGuest = useStore(s => s.setGuest)
  const [mode, setMode] = useState('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setErr(''); setInfo('')
    if (!email.includes('@')) { setErr(t('Enter an email address')); return }
    if (mode !== 'reset' && password.length < 6) { setErr(t('Use at least 6 characters.')); return }
    setBusy(true)
    const r = mode === 'up' ? await cloudSignUp(email, password)
      : mode === 'reset' ? await cloudReset(email)
      : await cloudSignIn(email, password)
    setBusy(false)
    if (r.error) { setErr(r.error); return }
    if (r.pending && mode === 'up') { setInfo(t('Check your email to confirm your account.')); return }
    if (mode === 'reset') { setInfo(t('Check your email for a link to reset your password.')); return }
    close?.()
  }
  const body = <>
    {err && <div className="card small" role="alert" style={{ textAlign: 'start', marginBottom: 12, color: 'var(--red)' }}>{err}</div>}
    {info && <div className="card small" role="status" style={{ textAlign: 'start', marginBottom: 12 }}>{info}</div>}
    <input className="input" type="email" autoComplete="email" inputMode="email" placeholder={t('Email address')} value={email} onChange={e => setEmail(e.target.value)} />
    {mode !== 'reset' && <>
      <div style={{ height: 10 }} />
      <input className="input" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} placeholder={t('Password')} value={password} onChange={e => setPassword(e.target.value)} />
    </>}
    <div style={{ height: 12 }} />
    <Button variant="primary" onClick={go} disabled={busy}>
      {mode === 'up' ? t('Create an account') : mode === 'reset' ? t('Send reset email') : t('Sign in')}
    </Button>
    <div style={{ height: 8 }} />
    {mode === 'in' && <Button variant="ghost" onClick={() => { setMode('reset'); setErr(''); setInfo('') }}>{t('Forgot your password?')}</Button>}
    {mode === 'in' && <Button variant="ghost" onClick={() => { setMode('up'); setErr(''); setInfo('') }}>{t('New here? Create an account')}</Button>}
    {mode !== 'in' && <Button variant="ghost" onClick={() => { setMode('in'); setErr(''); setInfo('') }}>{t('Already have an account? Sign in')}</Button>}
    {embedded && <Button variant="ghost" className="dim" onClick={() => setGuest(true)}>{t('Continue without account')}</Button>}
  </>
  if (!embedded) return <div style={{ textAlign: 'start' }}><h3>{mode === 'up' ? t('Create an account') : t('Sign in')}</h3>{body}</div>
  return body
}

export default function CloudLogin() {
  const wrap = { display: 'flex', flexDirection: 'column', justifyContent: 'center', minHeight: '78vh', textAlign: 'center' }
  return (
    <div className="narrow" style={wrap}>
      <h1 style={{ margin: '0 0 10px', display: 'flex', justifyContent: 'center' }}><BrandLogo size={36} /></h1>
      <div className="muted" style={{ marginBottom: 22 }}>{t('Your workouts. Your weights. Your profile.')}</div>
      <CloudForm embedded />
      <div className="dim small" style={{ marginTop: 18, lineHeight: 1.5 }}>{t('Each profile keeps its own plan, workouts & body weight.')}</div>
    </div>
  )
}
