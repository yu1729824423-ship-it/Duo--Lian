import { describe, expect, it } from 'vitest'
import { englishNamesDefault } from './web-edition.js'

describe('english name parentheses', () => {
  it('stays off for the language this build is in, and on for every other', () => {
    expect(englishNamesDefault('zh', 'zh')).toBe(false)
    expect(englishNamesDefault('de', 'zh')).toBe(true)
    expect(englishNamesDefault('zh', '')).toBe(true)
    expect(englishNamesDefault('en', 'zh')).toBe(true)
  })
})
