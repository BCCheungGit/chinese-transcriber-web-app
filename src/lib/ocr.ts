/**
 * OCR engine abstraction over Tesseract.js (v7).
 *
 * NOTE: the Chinese language models (~20–40 MB each) are downloaded from the
 * tesseract CDN on first use and cached in the browser by tesseract.js.
 * Self-hosting the models is a later mitigation (design doc §10).
 */
import { createWorker, PSM, type Worker } from 'tesseract.js'
import type { OcrLang, OcrLine, OcrResult, ProgressCallback } from './types'

/** Image inputs accepted by the engine (anything Tesseract can consume). */
export type OcrImageSource = HTMLCanvasElement | HTMLImageElement | File | Blob

/** One recognized line, shaped for the flattening helper (worker output subset). */
export interface RawOcrLine {
  text: string
  confidence: number
}

/** Subset of a v7 `Page` (blocks → paragraphs → lines) for the flattener. */
export interface RawOcrPage {
  blocks?: Array<{ paragraphs?: Array<{ lines?: RawOcrLine[] }> }> | null
}

/** A minimal OCR engine: recognize one image, and release resources. */
export interface OcrEngine {
  recognize(
    image: OcrImageSource,
    lang: OcrLang,
    onProgress?: ProgressCallback,
  ): Promise<OcrResult>
  terminate(): Promise<void>
}

/**
 * Flatten a v7 Page (blocks → paragraphs → lines) into clean `OcrLine[]`:
 * trims text, drops empty lines, rounds confidence to an integer.
 * Pure — unit-testable without tesseract.js.
 */
export function flattenOcrPage(page: RawOcrPage | null | undefined): OcrLine[] {
  const lines = (page?.blocks ?? [])
    .flatMap((block) => block.paragraphs ?? [])
    .flatMap((paragraph) => paragraph.lines ?? [])

  return lines
    .map((line) => ({
      text: line.text.replace(/\s+/g, ' ').trim(),
      confidence: Math.round(line.confidence),
    }))
    .filter((line) => line.text.length > 0)
}

/**
 * Progress reporting: v7 delivers logger messages (jobId, progress, status)
 * instead of DOM events. One recognition runs at a time in this app, so a
 * single "current callback" slot is enough — PR4's hook enforces that.
 */
let currentProgress: ProgressCallback | null = null

function handleLoggerMessage({ progress, status }: { progress?: number; status?: string }) {
  const emit = currentProgress
  if (!emit) return
  const clamped = Math.min(1, Math.max(0, progress ?? 0))
  if (status?.includes('recognizing')) {
    // Map worker 0–1 into the recognizing half of our 0–100 range.
    emit(50 + Math.round(clamped * 50), 'recognizing')
  } else {
    // Core/model loading statuses → the downloading half.
    emit(Math.round(clamped * 50), 'downloading')
  }
}

/** Worker cache keyed by language — avoids re-downloading models per call. */
const workerCache = new Map<OcrLang, Promise<Worker>>()

/** Get (or create) the cached worker for a language. Removes failed entries so callers can retry. */
async function getWorker(lang: OcrLang): Promise<Worker> {
  const cached = workerCache.get(lang)
  if (cached) return cached

  const creating = (async () => {
    const worker = await createWorker(lang, undefined, { logger: handleLoggerMessage })
    await worker.setParameters({
      // Fully automatic page segmentation: Tesseract picks the layout itself,
      // which copes better with mixed blocks (e.g. lyric sheets with chords)
      // than a single uniform block.
      tessedit_pageseg_mode: PSM.AUTO,
    })
    return worker
  })()

  workerCache.set(lang, creating)
  // Don't cache failures — let the caller retry.
  creating.catch(() => workerCache.delete(lang))
  return creating
}

/** Concrete engine backed by Tesseract.js (browser-only in practice). */
export class TesseractOcr implements OcrEngine {
  async recognize(
    image: OcrImageSource,
    lang: OcrLang,
    onProgress?: ProgressCallback,
  ): Promise<OcrResult> {
    currentProgress = onProgress ?? null
    try {
      onProgress?.(0, 'downloading')
      // Cached workers skip the model load on repeat calls; the logger still
      // drives progress for the recognition itself.
      const worker = await getWorker(lang)
      // v7 only returns `text` by default; ask for structured output so the
      // flattener gets lines with per-line confidence.
      const result = await worker.recognize(image, {}, { blocks: true })
      onProgress?.(100, 'recognizing')
      return { lines: flattenOcrPage(result.data) }
    } finally {
      currentProgress = null
    }
  }

  /** Terminate every cached worker (model memory is freed; CDN cache persists). */
  async terminate(): Promise<void> {
    const workers = [...workerCache.values()]
    workerCache.clear()
    await Promise.allSettled(workers.map((worker) => worker.then((w) => w.terminate())))
  }
}