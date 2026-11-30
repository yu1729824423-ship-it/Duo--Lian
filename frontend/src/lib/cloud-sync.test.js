import { describe, expect, it } from 'vitest'
import { adoptChoice, authErrorKey, authReturnUrl, cloudStatusKey, expectedVersion, readSaveResult, stateForCloud } from './cloud-sync.js'

describe('auth return url', () => {
  it('keeps the site prefix and puts the route in the hash', () => {
    const loc = { origin: 'https://opengym-jianshen.vercel.app', pathname: '/' }
    expect(authReturnUrl(loc, '#/home')).toBe('https://opengym-jianshen.vercel.app/#/home')
    expect(authReturnUrl({ origin: 'https://example.github.io', pathname: '/openGym-jianshen/' })).toBe('https://example.github.io/openGym-jianshen/#/home')
    expect(authReturnUrl({ origin: 'https://example.github.io', pathname: '/openGym-jianshen/index.html' }, '/settings')).toBe('https://example.github.io/openGym-jianshen/#/settings')
  })
})

describe('auth errors', () => {
  it('names the cases people actually hit', () => {
    expect(authErrorKey({ code: 'invalid_credentials', message: 'Invalid login credentials' })).toBe('Wrong email or password.')
    expect(authErrorKey({ code: 'email_not_confirmed' })).toBe('Confirm your email before signing in.')
    expect(authErrorKey({ message: 'User already registered' })).toBe('That email is already registered. Sign in instead.')
    expect(authErrorKey({ message: 'Password should be at least 6 characters' })).toBe('Use at least 6 characters.')
    expect(authErrorKey({ code: 'over_request_rate_limit' })).toBe('Too many tries. Wait a moment and try again.')
    expect(authErrorKey({ message: 'Failed to fetch' })).toBe('The account service did not answer. Your training stays on this device.')
  })
})

describe('adopting a cloud copy', () => {
  it('asks before uploading, and before replacing either side', () => {
    expect(adoptChoice({ localHas: true, remoteVersion: 0, remoteHas: false })).toBe('ask-upload')
    expect(adoptChoice({ localHas: false, remoteVersion: 4, remoteHas: true })).toBe('use-remote')
    expect(adoptChoice({ localHas: true, remoteVersion: 4, remoteHas: true })).toBe('ask-choose')
    expect(adoptChoice({ localHas: false, remoteVersion: 0, remoteHas: false })).toBe('empty')
    expect(adoptChoice({ localHas: true, remoteVersion: 2, remoteHas: false })).toBe('ask-upload')
  })
  it('names the version a save must send', () => {
    expect(expectedVersion({ remoteVersion: 0 })).toBe(0)
    expect(expectedVersion({ remoteVersion: 3 })).toBe(3)
    expect(expectedVersion({})).toBe(0)
  })
})

describe('sync status', () => {
  it('names each state the bar can be in', () => {
    expect(cloudStatusKey('syncing')).toBe('Syncing with your account…')
    expect(cloudStatusKey('synced')).toBe('Synced with your account')
    expect(cloudStatusKey('offline')).toBe('Saved here. It will sync when you are back online.')
    expect(cloudStatusKey('conflict')).toBe('Another device saved a newer copy.')
    expect(cloudStatusKey('held')).toBe('This device and the account both have training. Sync waits until you choose.')
    expect(cloudStatusKey('idle')).toBe('Signed in')
  })
})

describe('save_state answers', () => {
  it('reads a row or a one-element list, and a conflict', () => {
    expect(readSaveResult([{ user_id: 'u', data: { unit: 'kg' }, version: 2, conflict: false }])).toEqual({
      version: 2, data: { unit: 'kg' }, conflict: false, updatedAt: null,
    })
    expect(readSaveResult({ version: 5, data: { a: 1 }, conflict: true, updated_at: 't' })).toMatchObject({
      version: 5, conflict: true, updatedAt: 't',
    })
    expect(readSaveResult(null)).toBe(null)
    expect(readSaveResult([])).toBe(null)
  })
  it('keeps a plain copy of the profile', () => {
    const S = { unit: 'kg', workouts: [{ id: 'w' }] }
    expect(stateForCloud(S)).toEqual(S)
    expect(stateForCloud(S)).not.toBe(S)
  })
})
