// Sign-in and sync for the hosted web build. Local mode never calls this. The Node API is not
// involved: the profile is one JSON document in public.profiles_state, written through save_state.
import { Button } from '../components/ui.jsx'
import { hasData, useStore } from '../store/useStore.js'
import { t } from './i18n.js'
import { cloudOn, emailRedirect, supabase } from './supabase-client.js'
import { adoptChoice, authErrorKey, expectedVersion, readSaveResult, stateForCloud } from './cloud-sync.js'

export { cloudOn }

const VER_KEY = 'gym_cloud_ver'
const SAVE_MS = 1500

let version = 0
let uid = null
let hold = false
let dirty = false
let timer = null
let saving = false
let saveAgain = false
let conflictOpen = false
let declined = false
let status = 'idle'
const listeners = new Set()

function emit() { listeners.forEach(fn => { try { fn() } catch { /* a listener's own trouble */ } }) }
export function cloudSyncStatus() { return status }
export function subscribeCloudSync(fn) { listeners.add(fn); return () => listeners.delete(fn) }
function setStatus(next) { if (next === status) return; status = next; emit() }

function remember(id, ver) {
  uid = id
  version = ver
  try { localStorage.setItem(VER_KEY, JSON.stringify({ uid: id, version: ver })) } catch { /* the memory copy still stands */ }
}
function remembered(id) {
  try {
    const o = JSON.parse(localStorage.getItem(VER_KEY) || 'null')
    if (o && o.uid === id && Number.isFinite(Number(o.version))) return Number(o.version)
  } catch { /* ignore */ }
  return null
}

export function scheduleCloudSave() {
  if (!uid || hold || declined) return
  dirty = true
  clearTimeout(timer)
  timer = setTimeout(() => { timer = null; saveNow() }, SAVE_MS)
}

async function loadRow() {
  const sb = supabase()
  const { data, error } = await sb.from('profiles_state').select('data, version').eq('user_id', uid).maybeSingle()
  if (error) throw error
  return data || null
}

async function saveNow() {
  if (!uid || hold || saving) { if (saving) saveAgain = true; return }
  if (!dirty) return
  saving = true
  dirty = false
  setStatus('syncing')
  const sb = supabase()
  const payload = stateForCloud(useStore.getState().S)
  try {
    const { data, error } = await sb.rpc('save_state', { p_data: payload, p_expected_version: version })
    if (error) throw error
    const row = readSaveResult(data)
    if (!row) throw new Error('empty')
    if (row.conflict) {
      remember(uid, row.version)
      setStatus('conflict')
      openConflict(row)
      return
    }
    remember(uid, row.version)
    setStatus('synced')
  } catch {
    dirty = true
    setStatus('offline')
  } finally {
    saving = false
    if (saveAgain) { saveAgain = false; if (dirty && !hold) saveNow() }
  }
}

function openConflict(row) {
  if (conflictOpen) return
  conflictOpen = true
  hold = true
  import('../store/useUI.js').then(({ useUI }) => {
    useUI.getState().openSheet(close => <ConflictSheet row={row} close={close} />, { kind: 'center', locked: true })
  }).catch(() => { conflictOpen = false; hold = false })
}

function ConflictSheet({ row, close }) {
  const chooseCloud = () => {
    if (row.data) useStore.getState().adoptCloudCopy(row.data)
    dirty = false
    hold = false
    conflictOpen = false
    setStatus('synced')
    close()
  }
  const chooseDevice = () => {
    hold = false
    conflictOpen = false
    dirty = true
    close()
    saveNow()
  }
  return <>
    <h3>{t('Another device saved a newer copy.')}</h3>
    <p className="muted small">{t('Use the copy in the account, or replace it with this device.')}</p>
    <div style={{ height: 12 }} />
    <Button variant="primary" onClick={chooseCloud}>{t('Use the cloud copy')}</Button>
    <div style={{ height: 8 }} />
    <Button onClick={chooseDevice}>{t('Overwrite with this device')}</Button>
  </>
}

function askChoice(title, message, buttons) {
  return new Promise(resolve => {
    import('../store/useUI.js').then(({ useUI }) => {
      let settled = false
      const done = v => { if (settled) return; settled = true; resolve(v) }
      useUI.getState().openSheet(close => (
        <>
          <h3>{title}</h3>
          <p className="muted small">{message}</p>
          <div style={{ height: 12 }} />
          {buttons.map(b => <div key={b.id} style={{ marginBottom: 8 }}>
            <Button variant={b.variant} onClick={() => { close(); done(b.id) }}>{b.label}</Button>
          </div>)}
        </>
      ), { kind: 'center', locked: true })
    }).catch(() => resolve('later'))
  })
}

async function reconcile() {
  declined = false
  hold = true
  let row = null
  try {
    row = await loadRow()
  } catch {
    setStatus('offline')
    hold = false
    return
  }
  const remoteVersion = Number(row?.version) || 0
  const remoteHas = !!(row && hasData(row.data || {}))
  const localHas = hasData(useStore.getState().S)
  const choice = adoptChoice({ localHas, remoteVersion, remoteHas })
  if (choice === 'use-remote') {
    useStore.getState().adoptCloudCopy(row.data)
    remember(uid, remoteVersion)
    dirty = false
    hold = false
    setStatus('synced')
    return
  }
  if (choice === 'ask-upload') {
    const answer = await askChoice(
      t('Upload the training on this device to your account?'),
      t('Nothing is in the account yet. The plan, workouts and weigh-ins on this device can move into it.'),
      [{ id: 'yes', label: t('Upload'), variant: 'primary' }, { id: 'later', label: t('Not now'), variant: 'ghost' }],
    )
    remember(uid, expectedVersion({ remoteVersion }))
    hold = false
    if (answer === 'yes') { dirty = true; await saveNow() }
    else { declined = true; setStatus('held') }
    return
  }
  if (choice === 'ask-choose') {
    const answer = await askChoice(
      t('This account already has training on it.'),
      t('Use the copy in the account, or replace it with this device.'),
      [
        { id: 'yes', label: t('Use the cloud copy'), variant: 'primary' },
        { id: 'no', label: t('Overwrite with this device') },
        { id: 'later', label: t('Not now'), variant: 'ghost' },
      ],
    )
    if (answer === 'yes') {
      useStore.getState().adoptCloudCopy(row.data)
      remember(uid, remoteVersion)
      dirty = false
      hold = false
      setStatus('synced')
      return
    }
    remember(uid, remoteVersion)
    hold = false
    if (answer === 'no') { dirty = true; await saveNow() }
    else { declined = true; setStatus('held') }
    return
  }
  remember(uid, expectedVersion({ remoteVersion }))
  hold = false
  setStatus(remoteVersion > 0 ? 'synced' : 'idle')
}

let entering = null
export async function enterCloudSession(session) {
  const user = session?.user
  if (!user?.id) return
  if (entering) return entering
  if (uid === user.id && useStore.getState().cloudUser?.id === user.id) return
  const known = remembered(user.id)
  uid = user.id
  version = known == null ? 0 : known
  useStore.setState({ cloudUser: { id: user.id, email: user.email || '', name: user.email || '' } })
  useStore.getState().setGuest(false)
  entering = reconcile().finally(() => { entering = null })
  return entering
}

export async function bootCloud() {
  if (!cloudOn()) return
  const sb = supabase()
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      uid = null
      version = 0
      useStore.setState({ cloudUser: null })
      setStatus('idle')
    }
    if (event === 'PASSWORD_RECOVERY') {
      import('../components/CloudLogin.jsx').then(m => m.openNewPassword()).catch(() => {})
    }
    if (event === 'SIGNED_IN' && session?.user && session.user.id !== uid) {
      enterCloudSession(session).catch(() => setStatus('offline'))
    }
  })
  window.addEventListener('online', () => { if (dirty && uid) scheduleCloudSave() })
  const restored = await restoreSession()
  if (restored?.user) await enterCloudSession(restored)
}

async function restoreSession() {
  const sb = supabase()
  const url = new URL(window.location.href)
  const code = url.searchParams.get('code')
  if (code) {
    const { data, error } = await sb.auth.exchangeCodeForSession(code)
    url.searchParams.delete('code')
    const next = url.pathname + (url.searchParams.toString() ? '?' + url.searchParams.toString() : '') + (url.hash || '#/home')
    history.replaceState(null, '', next)
    if (error) return null
    return data.session
  }
  const { data } = await sb.auth.getSession()
  return data.session
}

export async function cloudSignUp(email, password) {
  const sb = supabase()
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: emailRedirect('#/home') },
  })
  if (error) return { error: t(authErrorKey(error)) }
  if (!data.session) return { pending: true }
  await enterCloudSession(data.session)
  return { ok: true }
}

export async function cloudSignIn(email, password) {
  const sb = supabase()
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
  if (error) return { error: t(authErrorKey(error)) }
  if (!data.session) return { pending: true }
  await enterCloudSession(data.session)
  return { ok: true }
}

export async function cloudReset(email) {
  const sb = supabase()
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: emailRedirect('#/home') })
  if (error) return { error: t(authErrorKey(error)) }
  return { ok: true }
}

export async function cloudUpdatePassword(password) {
  const sb = supabase()
  const { error } = await sb.auth.updateUser({ password })
  if (error) return { error: t(authErrorKey(error)) }
  return { ok: true }
}

export async function chooseCloudAgain() {
  declined = false
  await reconcile()
}

export async function cloudSignOut() {
  clearTimeout(timer)
  timer = null
  hold = true
  try { await supabase()?.auth.signOut() } catch { /* the local session is dropped either way */ }
  uid = null
  version = 0
  dirty = false
  hold = false
  declined = false
  useStore.setState({ cloudUser: null })
  useStore.getState().setGuest(true)
  setStatus('idle')
}
