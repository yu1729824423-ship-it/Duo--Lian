import { describe, expect, it } from 'vitest'
import { STARTER_PLANS } from '../../../api/coach/core/starter-plans.js'
import { ZH_ROUTINE_NAMES, routineTitle } from './zh-routine-names.js'

describe('Chinese starter routine titles', () => {
  it('names every starter routine in Chinese, and only then', () => {
    const names = Object.values(STARTER_PLANS).flatMap(p => p.routines.map(r => r[1]))
    expect(new Set(names).size).toBe(names.length)
    for (const name of names) {
      expect(ZH_ROUTINE_NAMES[name], name).toBeTruthy()
      expect(routineTitle(name, 'zh')).toBe(ZH_ROUTINE_NAMES[name])
      expect(routineTitle(name, '')).toBe(name)
      expect(routineTitle(name, 'en')).toBe(name)
    }
  })

  it('leaves a name the catalogue does not know exactly as it was typed', () => {
    expect(routineTitle('Monday Misery', 'zh')).toBe('Monday Misery')
    expect(routineTitle(null, 'zh')).toBe(null)
  })
})
