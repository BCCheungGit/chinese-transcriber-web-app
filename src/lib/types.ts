/** Tesseract language codes for the two supported Chinese scripts. */
export type ScriptLang = 'chi_sim' | 'chi_tra'

/**
 * Language code handed to Tesseract: a Chinese script alone, or paired with
 * the English model for mixed sheets (e.g. lyric sheets with chord names).
 */
export type OcrLang = ScriptLang | `${ScriptLang}+eng`

/** One recognized line of text with a 0–100 confidence score. */
export interface OcrLine {
  text: string
  confidence: number
}

/** The full OCR output, flattened to lines. */
export interface OcrResult {
  lines: OcrLine[]
}

/** Granular progress stages reported during transcription. */
export type ProgressStage = 'downloading' | 'recognizing'

/** Progress callback: percent (0–100) plus the current stage. */
export type ProgressCallback = (percent: number, stage: ProgressStage) => void