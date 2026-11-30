// The hosted web build's account. The URL and the publishable key are public (they ship in the
// browser). A service-role key is never read here. With either value missing, the app stays on
// the self-hosted API, or on this browser alone.
import { createClient } from '@supabase/supabase-js'
import { authReturnUrl } from './cloud-sync.js'

export function supabaseUrl() {
  const v = import.meta.env && import.meta.env.VITE_SUPABASE_URL
  return typeof v === 'string' ? v.trim() : ''
}

export function supabaseKey() {
  const v = import.meta.env && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  return typeof v === 'string' ? v.trim() : ''
}

/** Whether this build signs in and syncs through Supabase.
 *  Only the hosted web build (VITE_LOCAL_FIRST, `npm run build:web`) does. A self-hosted
 *  `npm run build` keeps passkeys and the Node API even when the public keys are in the file. */
export function cloudOn() {
  return import.meta.env.VITE_LOCAL_FIRST === '1' && !!(supabaseUrl() && supabaseKey())
}

let client = null
export function supabase() {
  if (!cloudOn()) return null
  if (!client) {
    client = createClient(supabaseUrl(), supabaseKey(), {
      auth: {
        flowType: 'pkce',
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  }
  return client
}

/** Email links come back to this exact page, hash route included. */
export function emailRedirect(hash = '#/home') {
  if (typeof window === 'undefined') return hash
  return authReturnUrl(window.location, hash)
}
