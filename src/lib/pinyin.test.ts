import { describe, expect, it } from 'vitest'
import { joinPinyin, toPinyin } from './pinyin'

describe('toPinyin', () => {
  it('converts a simple sentence with tone marks', async () => {
    expect(await toPinyin('你好世界')).toEqual([
      { hanzi: '你', pinyin: 'nǐ' },
      { hanzi: '好', pinyin: 'hǎo' },
      { hanzi: '世', pinyin: 'shì' },
      { hanzi: '界', pinyin: 'jiè' },
    ])
  })

  it('is context-aware for polyphonic characters (银行 → yín háng)', async () => {
    expect((await toPinyin('银行')).map((t) => t.pinyin)).toEqual(['yín', 'háng'])
    // Same character, different word → different reading.
    expect((await toPinyin('行走')).map((t) => t.pinyin)).toEqual(['xíng', 'zǒu'])
  })

  it('passes non-CJK chars through with pinyin: null (共3个)', async () => {
    expect(await toPinyin('共3个')).toEqual([
      { hanzi: '共', pinyin: 'gòng' },
      { hanzi: '3', pinyin: null },
      { hanzi: '个', pinyin: 'gè' },
    ])
  })

  it('returns all-null tokens for a punctuation-only string', async () => {
    expect(await toPinyin('，。！')).toEqual([
      { hanzi: '，', pinyin: null },
      { hanzi: '。', pinyin: null },
      { hanzi: '！', pinyin: null },
    ])
  })

  it('returns an empty array for an empty string', async () => {
    expect(await toPinyin('')).toEqual([])
  })

  it('emits exactly one token per input code point', async () => {
    const input = 'Hi，世界42！\n'
    expect(await toPinyin(input)).toHaveLength([...input].length)
  })

  it('keeps tone-marked ü (nǚ) rather than converting to v', async () => {
    expect((await toPinyin('女儿')).map((t) => t.pinyin)).toEqual(['nǚ', 'ér'])
  })

  it('passes hanzi the dictionary does not know through as themselves', async () => {
    expect(await toPinyin('㐀')).toEqual([{ hanzi: '㐀', pinyin: '㐀' }])
  })
})

describe('joinPinyin', () => {
  it('joins syllables with spaces by default', async () => {
    expect(joinPinyin(await toPinyin('你好世界'))).toBe('nǐ hǎo shì jiè')
  })

  it('joins syllables unspaced on request', async () => {
    expect(joinPinyin(await toPinyin('你好世界'), 'unspaced')).toBe('nǐhǎoshìjiè')
  })

  it('skips non-hanzi tokens', async () => {
    expect(joinPinyin(await toPinyin('共3个，好！'))).toBe('gòng gè hǎo')
  })

  it('returns an empty string when there is nothing to join', async () => {
    expect(joinPinyin([])).toBe('')
    expect(joinPinyin(await toPinyin('，。'))).toBe('')
  })
})