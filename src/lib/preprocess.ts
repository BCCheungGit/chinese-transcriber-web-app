/**
 * Image preprocessing for OCR: decode → downscale → grayscale/contrast boost.
 *
 * Tesseract performs better on high-contrast, reasonably-sized images. These
 * helpers are pure where possible (pixel math) so they can be unit-tested
 * without a browser environment.
 */

/** Max dimension for the downscaled image (longest side). */
export const MAX_SIDE = 2000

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
 * Grayscale + contrast stretch (min/max normalization to 0–255).
 * Operates on raw RGBA pixel data in place and returns the same buffer.
 * Pure pixel math — unit-testable without a DOM.
 */
export function grayscaleAndBoostContrast(pixels: Uint8ClampedArray): Uint8ClampedArray {
  // First pass: luminance + find min/max for the contrast stretch.
  let min = 255
  let max = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i]
    const g = pixels[i + 1]
    const b = pixels[i + 2]
    // Rec. 601 luma — good enough for document text.
    const luma = 0.299 * r + 0.587 * g + 0.114 * b
    pixels[i] = luma
    pixels[i + 1] = luma
    pixels[i + 2] = luma
    if (luma < min) min = luma
    if (luma > max) max = luma
  }

  // Second pass: stretch min..max across 0..255. Skip if the range is degenerate.
  const range = max - min
  if (range > 0) {
    const scale = 255 / range
    for (let i = 0; i < pixels.length; i += 4) {
      const v = (pixels[i] - min) * scale
      pixels[i] = v
      pixels[i + 1] = v
      pixels[i + 2] = v
    }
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
 * Preprocess an image element into a canvas ready for Tesseract:
 * downscaled to ≤ 2000px on the longest side, rotated clockwise in 90° steps,
 * grayscaled, contrast-boosted. Returns null if the image cannot be drawn
 * (browser-only path).
 */
export function preprocessToCanvas(
  img: HTMLImageElement,
  maxSide: number = MAX_SIDE,
  rotation: Rotation = 0,
): HTMLCanvasElement | null {
  const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, maxSide)
  const { width: outWidth, height: outHeight } = rotatedDimensions(width, height, rotation)
  const canvas = document.createElement('canvas')
  canvas.width = outWidth
  canvas.height = outHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Rotate around the canvas center, then draw the (downscaled) image centered
  // on the origin. Canvas y grows downward, so positive angles rotate clockwise.
  ctx.translate(outWidth / 2, outHeight / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(img, -width / 2, -height / 2, width, height)

  const imageData = ctx.getImageData(0, 0, outWidth, outHeight)
  grayscaleAndBoostContrast(imageData.data)
  ctx.putImageData(imageData, 0, 0)
  return canvas
}