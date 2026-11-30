// @vitest-environment happy-dom
// The Simplified Chinese static web build (VITE_LOCAL_FIRST) has no server on a file host.
// Boot opens the local profile instead of the sign-in screen. A server that answers keeps
// the ordinary sign-in flow, so the same files can still sit in front of a self-hosted API.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/api.js', () => ({ api: vi.fn() }))
vi.mock('./useUI.js', () => ({ useUI: { getState: () => ({ toast: vi.fn() }) } }))
vi.mock('../lib/web-edition.js', () => ({ LOCAL_FIRST: true, builtinDefaultLang: () => 'zh' }))

import { api } from '../lib/api.js'
import { useStore } from './useStore.js'

beforeEach(() => {
  localStorage.clear()
  api.mockReset()
  useStore.setState({ user: null, ready: false, config: null })
})
afterEach(() => {
  localStorage.clear()
  useStore.setState({ user: null, ready: false, config: null })
})

describe('local-first web boot', () => {
  it('opens as a guest when no server answers, and does not ask who is signed in', async () => {
    api.mockRejectedValue(Object.assign(new Error('offline'), { status: 0 }))
    await useStore.getState().boot()
    expect(useStore.getState().isGuest()).toBe(true)
    expect(useStore.getState().ready).toBe(true)
    expect(useStore.getState().user).toBeFalsy()
    expect(api.mock.calls.map(c => c[0])).toEqual(['/api/config'])
  })

  it('keeps the sign-in screen when a server answers and nobody is signed in', async () => {
    api.mockImplementation(async path => {
      if (path === '/api/config') return { allow_guest: true, signed_in: false }
      if (path === '/api/me') throw Object.assign(new Error('not signed in'), { status: 401 })
      throw new Error('unexpected ' + path)
    })
    await useStore.getState().boot()
    expect(useStore.getState().isGuest()).toBe(false)
    expect(useStore.getState().ready).toBe(true)
    expect(useStore.getState().user).toBeFalsy()
    // signed_in: false is the server saying nobody is here, so boot does not also ask /api/me.
    expect(api.mock.calls.map(c => c[0])).toEqual(['/api/config'])
  })
})
