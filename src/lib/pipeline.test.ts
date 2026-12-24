import { beforeEach, describe, expect, it, vi } from 'vitest'

// The image pipeline is browser-only; mock it. The OCR engine is injected
// per test, so tesseract.js is never loaded here (pipeline.ts imports it
// lazily, only when no engine is injected).
vi.mock('./preprocess', () => ({
  MAX_SIDE: 2000,
  decodeImage: vi.fn(async () => ({ naturalWidth: 800, naturalHeight: 600 })),
  preprocessToCanvas: vi.fn(() => ({ width: 800, height: 600 })),
}))

import { decodeImage, preprocessToCanvas } from './preprocess'
import type { OcrEngine, OcrImageSource } from './ocr'
import {
  composeOcrLang,
  describeTranscriptionError,
  formatTranscript,
  runPipeline,
  TranscriptionCancelledError,
} from './pipeline'
import type { OcrLang, OcrResult, ProgressCallback } from './types'

beforeEach(() => {
  vi.clearAllMocks()
})

function makeFile(): File {
  return new File(['fake-image-bytes'], 'photo.png', { type: 'image/png' })
}

interface EngineCall {
  image: OcrImageSource
  lang: OcrLang
  onProgress?: ProgressCallback
}

function mockEngine(result: OcrResult): OcrEngine & { calls: EngineCall[] } {
  const calls: EngineCall[] = []
  return {
    calls,
    recognize: vi.fn(
      async (image: OcrImageSource, lang: OcrLang, onProgress?: ProgressCallback) => {
        calls.push({ image, lang, onProgress })
        return result
      },
    ),
    terminate: vi.fn(async () => {}),
  }
}

describe('runPipeline', () => {
  it('converts OCR lines to hanzi + pinyin (real pinyin lib)', async () => {
    const engine = mockEngine({
      lines: [
        { text: '你好世界', confidence: 95 },
        { text: '银行', confidence: 90 },
      ],
    })

    const result = await runPipeline(makeFile(), 'chi_sim', { engine })

    expect(result).toEqual({
      lines: [
        { text: '你好世界', pinyin: 'nǐ hǎo shì jiè' },
        { text: '银行', pinyin: 'yín háng' },
      ],
    })
  })

  it('keeps non-hanzi characters out of the pinyin string', async () => {
    const engine = mockEngine({ lines: [{ text: '你好，世界！共3个', confidence: 90 }] })

    const result = await runPipeline(makeFile(), 'chi_sim', { engine })

    expect(result.lines[0].text).toBe('你好，世界！共3个')
    // Punctuation and digits carry no pinyin (pinyin: null) and are skipped.
    expect(result.lines[0].pinyin).toBe('nǐ hǎo shì jiè gòng gè')
  })

  it('passes the decoded image, language and progress callback to the engine', async () => {
    const file = makeFile()
    const onProgress = vi.fn()
    const engine = mockEngine({ lines: [] })

    await runPipeline(file, 'chi_tra', { engine, onProgress })

    expect(decodeImage).toHaveBeenCalledWith(file)
    expect(engine.calls).toHaveLength(1)
    expect(engine.calls[0].lang).toBe('chi_tra')
    expect(engine.calls[0].onProgress).toBe(onProgress)
    expect(engine.calls[0].image).toBe(vi.mocked(preprocessToCanvas).mock.results[0].value)
  })

  it('composes the +eng language code when withEnglish is set', async () => {
    const engine = mockEngine({ lines: [] })

    await runPipeline(makeFile(), 'chi_sim', { engine, withEnglish: true })

    expect(engine.calls[0].lang).toBe('chi_sim+eng')
  })

  it('defaults to the bare script language (no English model)', async () => {
    const engine = mockEngine({ lines: [] })

    await runPipeline(makeFile(), 'chi_tra', { engine })

    expect(engine.calls[0].lang).toBe('chi_tra')
  })

  it('forwards progress callbacks emitted by the engine', async () => {
    const onProgress = vi.fn()
    const engine: OcrEngine = {
      recognize: vi.fn(async (_image, _lang, report) => {
        report?.(30, 'downloading')
        report?.(80, 'recognizing')
        return { lines: [] }
      }),
      terminate: vi.fn(async () => {}),
    }

    await runPipeline(makeFile(), 'chi_sim', { engine, onProgress })

    expect(onProgress).toHaveBeenNthCalledWith(1, 30, 'downloading')
    expect(onProgress).toHaveBeenNthCalledWith(2, 80, 'recognizing')
  })

  it('throws a cancellation error when the signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const engine = mockEngine({ lines: [{ text: '你好', confidence: 90 }] })

    await expect(
      runPipeline(makeFile(), 'chi_sim', { engine, signal: controller.signal }),
    ).rejects.toBeInstanceOf(TranscriptionCancelledError)
    expect(decodeImage).not.toHaveBeenCalled()
    expect(engine.recognize).not.toHaveBeenCalled()
  })

  it('cancels after recognition when the signal aborts mid-run', async () => {
    const controller = new AbortController()
    const engine: OcrEngine = {
      recognize: vi.fn(async () => {
        controller.abort()
        return { lines: [{ text: '你好', confidence: 90 }] }
      }),
      terminate: vi.fn(async () => {}),
    }

    await expect(
      runPipeline(makeFile(), 'chi_sim', { engine, signal: controller.signal }),
    ).rejects.toBeInstanceOf(TranscriptionCancelledError)
  })

  it('propagates decode failures without touching the engine', async () => {
    vi.mocked(decodeImage).mockRejectedValueOnce(new Error('Could not decode the selected image.'))
    const engine = mockEngine({ lines: [] })

    await expect(runPipeline(makeFile(), 'chi_sim', { engine })).rejects.toThrow(
      'Could not decode the selected image.',
    )
    expect(engine.recognize).not.toHaveBeenCalled()
  })

  it('fails when the image cannot be preprocessed', async () => {
    vi.mocked(preprocessToCanvas).mockReturnValueOnce(null as unknown as HTMLCanvasElement)
    const engine = mockEngine({ lines: [] })

    await expect(runPipeline(makeFile(), 'chi_sim', { engine })).rejects.toThrow(
      'Could not process the image.',
    )
    expect(engine.recognize).not.toHaveBeenCalled()
  })

  it('forwards the rotation option to preprocessing', async () => {
    const engine = mockEngine({ lines: [] })

    await runPipeline(makeFile(), 'chi_sim', { engine, rotation: 90 })

    expect(vi.mocked(preprocessToCanvas)).toHaveBeenCalledWith(
      expect.anything(),
      2000,
      90,
    )
  })

  it('defaults rotation to 0', async () => {
    const engine = mockEngine({ lines: [] })

    await runPipeline(makeFile(), 'chi_sim', { engine })

    expect(vi.mocked(preprocessToCanvas)).toHaveBeenCalledWith(expect.anything(), 2000, 0)
  })
})

describe('composeOcrLang', () => {
  it('appends +eng only when requested', () => {
    expect(composeOcrLang('chi_sim', true)).toBe('chi_sim+eng')
    expect(composeOcrLang('chi_tra', true)).toBe('chi_tra+eng')
    expect(composeOcrLang('chi_sim', false)).toBe('chi_sim')
    expect(composeOcrLang('chi_tra', false)).toBe('chi_tra')
  })
})

describe('formatTranscript', () => {
  it('renders hanzi above pinyin, lines separated by a blank line', () => {
    expect(
      formatTranscript({
        lines: [
          { text: '你好', pinyin: 'nǐ hǎo' },
          { text: '世界', pinyin: 'shì jiè' },
        ],
      }),
    ).toBe('你好\nnǐ hǎo\n\n世界\nshì jiè')
  })

  it('renders an empty result as an empty string', () => {
    expect(formatTranscript({ lines: [] })).toBe('')
  })
})

describe('describeTranscriptionError', () => {
  it('maps decode failures to an image message', () => {
    expect(describeTranscriptionError(new Error('Could not decode the selected image.'))).toBe(
      'Could not read that image — try taking the photo again.',
    )
  })

  it('maps model/worker/network failures to a connection message', () => {
    const expected = 'Could not load the language model — check your connection and try again.'
    expect(describeTranscriptionError(new Error('Failed to load language traineddata'))).toBe(
      expected,
    )
    expect(describeTranscriptionError(new Error('network error while fetching worker'))).toBe(
      expected,
    )
  })

  it('falls back to a generic message', () => {
    const expected = 'Transcription failed — please try again.'
    expect(describeTranscriptionError(new Error('boom'))).toBe(expected)
    expect(describeTranscriptionError('weird')).toBe(expected)
    expect(describeTranscriptionError(null)).toBe(expected)
  })

  it('describes cancellation', () => {
    expect(describeTranscriptionError(new TranscriptionCancelledError())).toBe(
      'Transcription was cancelled.',
    )
  })
})