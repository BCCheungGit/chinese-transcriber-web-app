import { describe, expect, it } from 'vitest'
import { flattenOcrPage, type RawOcrPage } from './ocr'

describe('flattenOcrPage', () => {
  it('returns an empty array for missing pages or blocks', () => {
    expect(flattenOcrPage(undefined)).toEqual([])
    expect(flattenOcrPage(null)).toEqual([])
    expect(flattenOcrPage({})).toEqual([])
    expect(flattenOcrPage({ blocks: null })).toEqual([])
  })

  it('flattens blocks → paragraphs → lines', () => {
    const page: RawOcrPage = {
      blocks: [
        {
          paragraphs: [
            { lines: [{ text: '第一行', confidence: 90 }] },
            { lines: [{ text: '第二行', confidence: 80 }] },
          ],
        },
        { paragraphs: [{ lines: [{ text: '第三行', confidence: 70 }] }] },
      ],
    }
    expect(flattenOcrPage(page)).toEqual([
      { text: '第一行', confidence: 90 },
      { text: '第二行', confidence: 80 },
      { text: '第三行', confidence: 70 },
    ])
  })

  it('trims text and rounds confidence', () => {
    const page: RawOcrPage = {
      blocks: [{ paragraphs: [{ lines: [{ text: '  你好  世界 \n', confidence: 90.6 }] }] }],
    }
    expect(flattenOcrPage(page)).toEqual([{ text: '你好 世界', confidence: 91 }])
  })

  it('collapses runs of whitespace (tabs, newlines, spaces) to single spaces', () => {
    const page: RawOcrPage = {
      blocks: [{ paragraphs: [{ lines: [{ text: '你\t好\n\n世  界', confidence: 50 }] }] }],
    }
    expect(flattenOcrPage(page)).toEqual([{ text: '你 好 世 界', confidence: 50 }])
  })

  it('drops empty and whitespace-only lines', () => {
    const page: RawOcrPage = {
      blocks: [
        {
          paragraphs: [
            {
              lines: [
                { text: '', confidence: 10 },
                { text: '   \n ', confidence: 20 },
                { text: '有效', confidence: 30 },
              ],
            },
          ],
        },
      ],
    }
    expect(flattenOcrPage(page)).toEqual([{ text: '有效', confidence: 30 }])
  })

  it('tolerates blocks/paragraphs missing their arrays', () => {
    const page: RawOcrPage = { blocks: [{}, { paragraphs: [{}] }, { paragraphs: [] }] }
    expect(flattenOcrPage(page)).toEqual([])
  })
})