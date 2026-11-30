// The Simplified Chinese static web edition (npm run build:web / dev:web).
//
// VITE_DEFAULT_LANG is baked in at build time. The Chinese web build sets it to zh, so a profile
// that never picked a language opens in Simplified Chinese before /api/config answers, and still
// does when there is no server at all. Unset (the phone apps, the self-hosted web image, tests)
// it changes nothing.
//
// VITE_LOCAL_FIRST=1 is the same build's other half: a file host has no API, so boot goes
// straight into the local profile (localStorage) instead of waiting on a sign-in screen that
// cannot succeed. A reachable server still uses the ordinary sign-in flow.

/** The language baked into this build, or '' when the build did not set one. */
export function builtinDefaultLang() {
  const v = import.meta.env && import.meta.env.VITE_DEFAULT_LANG
  return typeof v === 'string' ? v.trim() : ''
}

/** Whether this build should open locally when no server answers. */
export const LOCAL_FIRST = import.meta.env.VITE_LOCAL_FIRST === '1'

/**
 * Whether translated exercise names also show the English original in parentheses,
 * when the profile has not chosen. The Chinese web edition leaves them off: the
 * screen is Simplified Chinese. Any other build keeps the app's usual default, on.
 * A choice saved in `enParens` always wins over this.
 */
export function englishNamesDefault(lang, builtin = builtinDefaultLang()) {
  return builtin !== lang
}
