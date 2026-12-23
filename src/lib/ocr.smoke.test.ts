/**
 * Manual smoke test: runs the real Tesseract engine on a printed-Chinese
 * fixture image. Not part of `npm test` (downloads a ~20 MB model on first
 * run). To run:
 *
 *   PowerShell:  $env:SMOKE='1'; npm run test:smoke
 *   bash:        SMOKE=1 npm run test:smoke
 */
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { TesseractOcr, type OcrImageSource } from './ocr'

const enabled = process.env.SMOKE === '1'

describe.skipIf(!enabled)('OCR smoke test (fixture: printed-sample.png)', () => {
  it(
    'recognizes the printed fixture with confidence',
    async () => {
      const engine = new TesseractOcr()
      try {
        // The node-side tesseract loader accepts file paths; the engine's
        // OcrImageSource type describes the browser inputs (canvas/blob).
        const fixture = fileURLToPath(new URL('./__fixtures__/printed-sample.png', import.meta.url))
        const result = await engine.recognize(fixture as unknown as OcrImageSource, 'chi_sim')

        console.log('Recognized lines:', JSON.stringify(result.lines, null, 2))
        expect(result.lines.length).toBeGreaterThan(0)
        // The fixture says 你好世界，中文测试！ — require a few of its chars back.
        const joined = result.lines.map((l) => l.text).join('')
        expect(joined).toContain('你')
        expect(result.lines.every((l) => l.confidence >= 0 && l.confidence <= 100)).toBe(true)
      } finally {
        await engine.terminate()
      }
    },
    180_000,
  )
})