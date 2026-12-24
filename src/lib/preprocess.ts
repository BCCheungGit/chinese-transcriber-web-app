/**
 * Image preprocessing for OCR: decode → resize → grayscale → denoise →
 * binarize (with a contrast-stretch fallback).
 *
 * Tesseract performs best on high-contrast, reasonably-sized images: small
 * photos are upscaled toward MAX_SIDE, speckle noise is removed with a 3×3
 * median filter, and well-lit sheets are binarized with an Otsu threshold.
 * These helpers are pure where possible (pixel math) so they can be
 * unit-tested without a browser environment.
 */

/** Max dimension for the processed image (longest side). */
export const MAX_SIDE = 2000

/** Upscale images whose longest side is below this (phone photos of small text). */
export const MIN_UPSCALE_SIDE = 1500

/** Never upscale by more than this factor (bounds memory/time on tiny images). */
export const MAX_UPSCALE_SCALE = 2

/** Grayscale values at or above this count as "white" for the degeneracy check. */
const WHITE_LEVEL = 240

/** Fraction of white pixels beyond which (or below which) Otsu is meaningless. */
const WHITE_FRACTION_MIN = 0.02
const WHITE_FRACTION_MAX = 0.98

/** Clockwise rotation (quarter turns) applied to an image before OCR. */
export type Rotation = 0 | 90 | 180 | 270

/** Decode an image File into an HTMLImageElement. Browser-only. */
export async function decodeImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('Could not decode the selected image.'))
      img.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Compute the downscaled dimensions for an image, capping the longest side. */
export function fitWithin(width: number, height: number, maxSide: number = MAX_SIDE): {
  width: number
  height: number
} {
  const longest = Math.max(width, height)
  if (longest <= maxSide || longest === 0) {
    return { width, height }
  }
  const scale = maxSide / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/**
 * Upscale small images toward MAX_SIDE (capped at MAX_UPSCALE_SCALE). Images
 * at or above `minSide` are left untouched; this never downscales. Phone
 * photos of small printed text often land below MIN_UPSCALE_SIDE, where
 * upscaling gives Tesseract more pixels per character.
 */
export function upscaleIfNeeded(
  width: number,
  height: number,
  minSide: number = MIN_UPSCALE_SIDE,
  maxScale: number = MAX_UPSCALE_SCALE,
): { width: number; height: number } {
  const longest = Math.max(width, height)
  if (longest === 0 || longest >= minSide) {
    return { width, height }
  }
  const scale = Math.min(maxScale, MAX_SIDE / longest)
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Grayscale in place (Rec. 601 luma). Returns the same buffer. */
export function grayscale(pixels: Uint8ClampedArray): Uint8ClampedArray {
  for (let i = 0; i < pixels.length; i += 4) {
    const luma = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]
    pixels[i] = luma
    pixels[i + 1] = luma
    pixels[i + 2] = luma
  }
  return pixels
}

/** Contrast stretch in place: min/max normalize to 0–255. Skips degenerate ranges. */
export function stretchContrast(pixels: Uint8ClampedArray): Uint8ClampedArray {
  let min = 255
  let max = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const value = pixels[i]
    if (value < min) min = value
    if (value > max) max = value
  }
  const range = max - min
  if (range > 0) {
    const scale = 255 / range
    for (let i = 0; i < pixels.length; i += 4) {
      const value = (pixels[i] - min) * scale
      pixels[i] = value
      pixels[i + 1] = value
      pixels[i + 2] = value
    }
  }
  return pixels
}

/**
 * Grayscale + contrast stretch (min/max normalization to 0–255).
 * Operates on raw RGBA pixel data in place and returns the same buffer.
 * Pure pixel math — unit-testable without a DOM.
 */
export function grayscaleAndBoostContrast(pixels: Uint8ClampedArray): Uint8ClampedArray {
  grayscale(pixels)
  stretchContrast(pixels)
  return pixels
}

/**
 * 3×3 median filter over the RGB channels (alpha untouched), clamping at the
 * image edges. Removes salt-and-pepper speckle from camera noise while
 * preserving character strokes and edges. Pure pixel math — unit-testable.
 */
export function medianFilter3x3(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  // Snapshot the input: filtering in place would feed already-filtered
  // neighbors back into the window and bias the result.
  const source = new Uint8ClampedArray(pixels)
  const window = new Uint8ClampedArray(9)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4
      for (let channel = 0; channel < 3; channel++) {
        let count = 0
        for (let dy = -1; dy <= 1; dy++) {
          const sy = Math.min(height - 1, Math.max(0, y + dy))
          for (let dx = -1; dx <= 1; dx++) {
            const sx = Math.min(width - 1, Math.max(0, x + dx))
            window[count++] = source[(sy * width + sx) * 4 + channel]
          }
        }
        // Insertion sort the 9 samples, then take the middle one.
        for (let i = 1; i < 9; i++) {
          const value = window[i]
          let j = i - 1
          while (j >= 0 && window[j] > value) {
            window[j + 1] = window[j]
            j--
          }
          window[j + 1] = value
        }
        pixels[out + channel] = window[4]
      }
    }
  }
  return pixels
}

/**
 * Otsu's method: the grayscale threshold that maximizes between-class
 * variance of the 256-bin histogram. Returns null when the histogram is
 * degenerate — flat, or ≥ 98% / ≤ 2% white — where any split would be
 * meaningless (e.g. dim or overexposed photos).
 */
export function otsuThreshold(pixels: Uint8ClampedArray): number | null {
  const histogram = new Uint32Array(256)
  let total = 0
  for (let i = 0; i < pixels.length; i += 4) {
    histogram[pixels[i]]++
    total++
  }
  if (total === 0) return null

  let distinct = 0
  let whiteCount = 0
  for (let value = 0; value < 256; value++) {
    if (histogram[value] > 0) distinct++
    if (value >= WHITE_LEVEL) whiteCount += histogram[value]
  }
  const whiteFraction = whiteCount / total
  if (distinct <= 1 || whiteFraction <= WHITE_FRACTION_MIN || whiteFraction >= WHITE_FRACTION_MAX) {
    return null
  }

  let sum = 0
  for (let value = 0; value < 256; value++) {
    sum += value * histogram[value]
  }

  // Sweep candidate thresholds: ink = bins [0, t-1], paper = bins [t, 255].
  let weightInk = 0
  let sumInk = 0
  let bestThreshold = 1
  let bestVariance = 0
  for (let t = 1; t < 256; t++) {
    weightInk += histogram[t - 1]
    if (weightInk === 0) continue
    const weightPaper = total - weightInk
    if (weightPaper === 0) break
    sumInk += (t - 1) * histogram[t - 1]
    const meanInk = sumInk / weightInk
    const meanPaper = (sum - sumInk) / weightPaper
    const variance = weightInk * weightPaper * (meanInk - meanPaper) ** 2
    if (variance > bestVariance) {
      bestVariance = variance
      bestThreshold = t
    }
  }
  return bestThreshold
}

/** Binarize in place: pixels ≥ threshold → 255 (paper), otherwise 0 (ink). */
export function binarize(pixels: Uint8ClampedArray, threshold: number): Uint8ClampedArray {
  for (let i = 0; i < pixels.length; i += 4) {
    const value = pixels[i] >= threshold ? 255 : 0
    pixels[i] = value
    pixels[i + 1] = value
    pixels[i + 2] = value
  }
  return pixels
}

/**
 * Prepare grayscaled RGBA pixels for OCR: median-denoise, then binarize with
 * an Otsu threshold. Falls back to a contrast stretch when the histogram is
 * degenerate (flat, dim, or overexposed), keeping Tesseract a usable
 * grayscale image instead of a meaningless black/white split.
 */
export function prepareForOcr(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  grayscale(pixels)
  medianFilter3x3(pixels, width, height)
  const threshold = otsuThreshold(pixels)
  if (threshold === null) {
    stretchContrast(pixels)
  } else {
    binarize(pixels, threshold)
  }
  return pixels
}

/** Dimensions of the canvas after applying a clockwise rotation (quarter turns). */
export function rotatedDimensions(
  width: number,
  height: number,
  rotation: Rotation,
): { width: number; height: number } {
  return rotation === 90 || rotation === 270
    ? { width: height, height: width }
    : { width, height }
}

/** Advance a rotation one clockwise quarter turn (90° → 180° → 270° → 0°). */
export function nextRotation(rotation: Rotation): Rotation {
  return ((rotation + 90) % 360) as Rotation
}

/**
 * Preprocess an image element into a canvas ready for Tesseract: small photos
 * are upscaled (then capped at `maxSide` on the longest side), rotated
 * clockwise in 90° steps, grayscaled, denoised, and binarized (contrast
 * stretch fallback). Returns null if the image cannot be drawn
 * (browser-only path).
 */
export function preprocessToCanvas(
  img: HTMLImageElement,
  maxSide: number = MAX_SIDE,
  rotation: Rotation = 0,
): HTMLCanvasElement | null {
  const upscaled = upscaleIfNeeded(img.naturalWidth, img.naturalHeight)
  const { width, height } = fitWithin(upscaled.width, upscaled.height, maxSide)
  const { width: outWidth, height: outHeight } = rotatedDimensions(width, height, rotation)
  const canvas = document.createElement('canvas')
  canvas.width = outWidth
  canvas.height = outHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Rotate around the canvas center, then draw the (resized) image centered
  // on the origin. Canvas y grows downward, so positive angles rotate clockwise.
  ctx.translate(outWidth / 2, outHeight / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(img, -width / 2, -height / 2, width, height)

  const imageData = ctx.getImageData(0, 0, outWidth, outHeight)
  prepareForOcr(imageData.data, outWidth, outHeight)
  ctx.putImageData(imageData, 0, 0)
  return canvas
}