// Starter-plan routine titles for the Simplified Chinese web build.
//
// Those titles are stored on the routine itself (they are the user's plan, not a UI string),
// and the catalogue keeps them in English so a shared plan reads the same everywhere. The
// Chinese web edition names them in Chinese at the moment they are created. Every other build
// leaves the English title alone.

import { builtinDefaultLang } from './web-edition.js'

export const ZH_ROUTINE_NAMES = {
  'Push Day': '推日',
  'Pull Day': '拉日',
  'Leg Day': '腿日',
  'Upper A': '上肢 A',
  'Lower A': '下肢 A',
  'Upper B': '上肢 B',
  'Lower B': '下肢 B',
  'Full Body A': '全身 A',
  'Full Body B': '全身 B',
  'Full Body C': '全身 C',
  '5×5 A': '5×5 A',
  '5×5 B': '5×5 B',
  '5×5 C': '5×5 C',
  'Bodyweight A': '自重 A',
  'Bodyweight B': '自重 B',
  'Dumbbells A': '哑铃 A',
  'Dumbbells B': '哑铃 B',
  'Bands A': '弹力带 A',
  'Bands B': '弹力带 B',
  'Hotel room': '酒店房间',
}

/** The title a new starter routine should be saved under, in this build's language. */
export function routineTitle(name, lang = builtinDefaultLang()) {
  if (lang !== 'zh' || typeof name !== 'string') return name
  return ZH_ROUTINE_NAMES[name] || name
}
