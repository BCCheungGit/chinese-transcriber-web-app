/**
 * Hanzi → pinyin (with tone marks) conversion via pinyin-pro.
 *
 * The conversion is context-aware (polyphonic characters get the reading that
 * fits their word: 行 in 银行 → háng, in 行走 → xíng), and pinyin-pro's array
 * output is 1:1 with the input code points, so every character can be paired
 * with its reading.
 *
 * pinyin-pro ships a large dictionary, so it is dynamic-imported on first
 * use: the initial page load stays lean and the dictionary is only fetched
 * when a transcription actually needs it (the browser caches the chunk).
 */

/** One source character and its pinyin reading (`null` when not a hanzi). */
export interface PinyinToken {
  hanzi: string
  pinyin: string | null
}

/**
 * CJK Unified Ideographs (covers both simplified and traditional), plus
 * Extension A and the compatibility block. Characters outside this set
 * (punctuation, digits, latin, whitespace, emoji) pass through untouched.
 */
const CJK_PATTERN = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/

/**
 * Convert text into per-character tokens aligned to the source.
 * Hanzi get tone-marked pinyin (e.g. 你 → `nǐ`); everything else passes
 * through with `pinyin: null`. Characters pinyin-pro doesn't know come back
 * as themselves. One token per input code point, always. Async: the
 * pinyin-pro dictionary is loaded on the first call.
 */
export async function toPinyin(text: string): Promise<PinyinToken[]> {
  const { pinyin } = await import('pinyin-pro')
  const chars = [...text]
  const readings = pinyin(text, { type: 'array', toneType: 'symbol' })
  return chars.map((char, index) => ({
    hanzi: char,
    pinyin: CJK_PATTERN.test(char) ? (readings[index] ?? char) : null,
  }))
}

/** How `joinPinyin` concatenates syllables. */
export type PinyinSpacing = 'spaced' | 'unspaced'

/**
 * Join the pinyin readings of tokens into one string, skipping non-hanzi
 * tokens (`pinyin: null`). E.g. 你好 → `nǐ hǎo` (spaced, the default) or
 * `nǐhǎo` (unspaced).
 */
export function joinPinyin(tokens: PinyinToken[], spacing: PinyinSpacing = 'spaced'): string {
  const syllables = tokens.flatMap((token) => (token.pinyin === null ? [] : [token.pinyin]))
  return spacing === 'spaced' ? syllables.join(' ') : syllables.join('')
}