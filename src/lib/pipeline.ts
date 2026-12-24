/**
 * Transcription pipeline: image File → OCR → per-line pinyin.
 *
 * Pure orchestration — the work lives in `preprocess.ts` (image prep),
 * `ocr.ts` (recognition) and `pinyin.ts` (readings). The OCR engine is
 * injected, or lazily imported on first use, so tests run with a mock
 * engine and the tesseract.js bundle stays out of the initial page load.
 */
import { decodeImage, MAX_SIDE, preprocessToCanvas, type Rotation } from './preprocess'
import { joinPinyin, toPinyin } from './pinyin'
import type { OcrEngine } from './ocr'
import type { OcrLang, ProgressCallback, ScriptLang } from './types'

/** One recognized line with its pinyin reading (spaced syllables). */
export interface TranscribedLine {
  text: string
  pinyin: string
}

/** Full pipeline output: one entry per recognized line, in reading order. */
export interface TranscriptionResult {
  lines: TranscribedLine[]
}

export interface RunPipelineOptions {
  /** Forwarded to the OCR engine for progress reporting. */
  onProgress?: ProgressCallback
  /** Aborting the signal cancels between stages (and after recognition). */
  signal?: AbortSignal
  /** OCR engine override (tests). Defaults to a lazily-imported TesseractOcr. */
  engine?: OcrEngine
  /** Longest-side cap for preprocessing (defaults to MAX_SIDE). */
  maxSide?: number
  /** Clockwise rotation applied to the image before OCR (defaults to 0). */
  rotation?: Rotation
  /** Also load the English model so chords/Latin text on the sheet are read
   *  (appends `+eng` to the language code). Defaults to false. */
  withEnglish?: boolean
}

/** Thrown when a run is cancelled via its AbortSignal. */
export class TranscriptionCancelledError extends Error {
  constructor() {
    super('Transcription was cancelled.')
    this.name = 'TranscriptionCancelledError'
  }
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new TranscriptionCancelledError()
}

/** Resolve the OCR engine: injected first, else lazy-import the real one. */
async function resolveEngine(injected?: OcrEngine): Promise<OcrEngine> {
  if (injected) return injected
  const { TesseractOcr } = await import('./ocr')
  return new TesseractOcr()
}

/** Combine a script language with the optional `+eng` chord/English model. */
export function composeOcrLang(lang: ScriptLang, withEnglish: boolean): OcrLang {
  return withEnglish ? `${lang}+eng` : lang
}

/**
 * Run the full transcription: decode → preprocess → OCR → pinyin.
 * Progress is reported by the engine (downloading 0–50, recognizing 50–100);
 * an aborted `signal` cancels at the next checkpoint.
 */
export async function runPipeline(
  file: File,
  lang: ScriptLang,
  options: RunPipelineOptions = {},
): Promise<TranscriptionResult> {
  const {
    onProgress,
    signal,
    engine,
    maxSide = MAX_SIDE,
    rotation = 0,
    withEnglish = false,
  } = options

  throwIfAborted(signal)
  const image = await decodeImage(file)
  throwIfAborted(signal)

  const canvas = preprocessToCanvas(image, maxSide, rotation)
  if (!canvas) throw new Error('Could not process the image.')
  throwIfAborted(signal)

  const ocrEngine = await resolveEngine(engine)
  const result = await ocrEngine.recognize(canvas, composeOcrLang(lang, withEnglish), onProgress)
  throwIfAborted(signal)

  const lines = await Promise.all(
    result.lines.map(async ({ text }) => ({
      text,
      pinyin: joinPinyin(await toPinyin(text)),
    })),
  )

  return { lines }
}

/** Format a result as plain text (hanzi line + pinyin line) for copy/download. */
export function formatTranscript(result: TranscriptionResult): string {
  return result.lines.map(({ text, pinyin }) => `${text}\n${pinyin}`).join('\n\n')
}

/** Map pipeline/OCR errors to friendly, user-facing messages. */
export function describeTranscriptionError(error: unknown): string {
  if (error instanceof TranscriptionCancelledError) return 'Transcription was cancelled.'

  const message = error instanceof Error ? error.message : String(error ?? 'Unknown error')

  if (/could not (decode|process)/i.test(message)) {
    return 'Could not read that image — try taking the photo again.'
  }
  if (/model|traineddata|worker|language|network|fetch/i.test(message)) {
    return 'Could not load the language model — check your connection and try again.'
  }
  return 'Transcription failed — please try again.'
}