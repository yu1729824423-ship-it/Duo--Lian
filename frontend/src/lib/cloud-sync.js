// Decisions for the hosted account (Supabase), kept free of the client so they can be tested
// without a network. The table and the save_state function already exist; this only interprets
// their answers.

/** Where a sign-in email should send the browser back: this page's own origin, path and hash. */
export function authReturnUrl(loc, hash = '#/home') {
  const origin = loc?.origin || ''
  const path = String(loc?.pathname || '/')
  const base = path.endsWith('/') ? path : path.replace(/[^/]+$/, '')
  const route = hash.startsWith('#') ? hash : '#' + hash
  return origin + base + route
}

/** A thrown auth error as one of the app's own sentences. */
export function authErrorKey(error) {
  const code = String(error?.code || '').toLowerCase()
  const msg = String(error?.message || error || '').toLowerCase()
  if (!code && !msg) return 'The account service did not answer. Your training stays on this device.'
  if (code.includes('invalid_credentials') || msg.includes('invalid login') || msg.includes('invalid credentials')) return 'Wrong email or password.'
  if (code.includes('email_not_confirmed') || msg.includes('email not confirmed')) return 'Confirm your email before signing in.'
  if (code.includes('user_already') || msg.includes('already registered') || msg.includes('already been registered')) return 'That email is already registered. Sign in instead.'
  if (code.includes('weak_password') || msg.includes('at least 6') || msg.includes('should be at least')) return 'Use at least 6 characters.'
  if (code.includes('over_request') || code.includes('too_many') || msg.includes('rate limit') || msg.includes('too many')) return 'Too many tries. Wait a moment and try again.'
  if (msg.includes('failed to fetch') || msg.includes('network') || msg.includes('fetch')) return 'The account service did not answer. Your training stays on this device.'
  return 'The account service did not answer. Your training stays on this device.'
}

/**
 * What to ask when a person signs in.
 * localHas: this browser already has workouts, routines or weigh-ins.
 * remoteVersion: profiles_state.version, 0 when there is no row.
 * remoteHas: the cloud row itself holds training data.
 */
export function adoptChoice({ localHas, remoteVersion = 0, remoteHas = false }) {
  const cloud = remoteVersion > 0 && remoteHas
  if (localHas && !cloud) return 'ask-upload'
  if (!localHas && cloud) return 'use-remote'
  if (localHas && cloud) return 'ask-choose'
  return 'empty'
}

/** The version save_state expects. A missing row is 0. A row, even an empty one, must be named. */
export function expectedVersion({ remoteVersion = 0 } = {}) {
  const n = Number(remoteVersion)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** One row from save_state, whether PostgREST handed back an object or a one-element list. */
export function readSaveResult(data) {
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object') return null
  const version = Number(row.version)
  return {
    version: Number.isFinite(version) ? version : 0,
    data: row.data && typeof row.data === 'object' ? row.data : null,
    conflict: row.conflict === true,
    updatedAt: row.updated_at || null,
  }
}

/** The sentence under the account for the current sync. */
export function cloudStatusKey(status) {
  if (status === 'syncing') return 'Syncing with your account…'
  if (status === 'synced') return 'Synced with your account'
  if (status === 'offline') return 'Saved here. It will sync when you are back online.'
  if (status === 'conflict') return 'Another device saved a newer copy.'
  if (status === 'held') return 'This device and the account both have training. Sync waits until you choose.'
  return 'Signed in'
}

/** JSON the cloud can store. Drops anything a structured clone cannot keep. */
export function stateForCloud(S) {
  try { return JSON.parse(JSON.stringify(S ?? {})) } catch { return {} }
}
