import { describe, expect, it } from 'vitest'
import {
  binarize,
  fitWithin,
  grayscaleAndBoostContrast,
  MAX_SIDE,
  medianFilter3x3,
  nextRotation,
  otsuThreshold,
  prepareForOcr,
  rotatedDimensions,
  upscaleIfNeeded,
} from './preprocess'
import type { Rotation } from './preprocess'

/** Build a 1×N RGBA buffer from [r,g,b] triples. */
function bufferOf(pixels: Array<[number, number, number]>): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels.length * 4)
  pixels.forEach(([r, g, b], i) => {
    out[i * 4] = r
    out[i * 4 + 1] = g
    out[i * 4 + 2] = b
    out[i * 4 + 3] = 255
  })
  return out
}

/** Build an W×H RGBA buffer from a flat list of gray levels (row-major). */
function grayBuffer(values: number[]): Uint8ClampedArray {
  return bufferOf(values.map((v) => [v, v, v] as [number, number, number]))
}

describe('fitWithin', () => {
  it('leaves images smaller than the cap untouched', () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 })
  })

  it('downscales landscape images to the cap on the longest side', () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 2000, height: 1500 })
  })

  it('downscales portrait images to the cap on the longest side', () => {
    expect(fitWithin(100, 4000)).toEqual({ width: 50, height: 2000 })
  })

  it('respects a custom maxSide', () => {
    expect(fitWithin(1000, 400, 500)).toEqual({ width: 500, height: 200 })
  })

  it('rounds dimensions and never returns zero', () => {
    const { width, height } = fitWithin(3000, 2001)
    expect(width).toBe(2000)
    expect(height).toBe(1334) // 2001 * 2/3 = 1334 exactly
    const tiny = fitWithin(1, 3000, 2)
    expect(tiny.width).toBe(1)
    expect(tiny.height).toBe(2)
  })

  it('handles degenerate zero dimensions', () => {
    expect(fitWithin(0, 0)).toEqual({ width: 0, height: 0 })
  })
})

describe('rotation helpers', () => {
  it('swaps dimensions only for quarter turns', () => {
    expect(rotatedDimensions(800, 600, 0)).toEqual({ width: 800, height: 600 })
    expect(rotatedDimensions(800, 600, 90)).toEqual({ width: 600, height: 800 })
    expect(rotatedDimensions(800, 600, 180)).toEqual({ width: 800, height: 600 })
    expect(rotatedDimensions(800, 600, 270)).toEqual({ width: 600, height: 800 })
  })

  it('advances rotations clockwise through the quarter turns', () => {
    const order: Rotation[] = [90, 180, 270, 0]
    let rotation: Rotation = 0
    for (const expected of order) {
      expect(nextRotation(rotation)).toBe(expected)
      rotation = nextRotation(rotation)
    }
  })
})

describe('grayscaleAndBoostContrast', () => {
  it('stretches a black/white image across the full range', () => {
    const pixels = bufferOf([
      [0, 0, 0],
      [255, 255, 255],
    ])
    grayscaleAndBoostContrast(pixels)
    expect(pixels[0]).toBe(0)
    expect(pixels[4]).toBe(255)
    // Grayscale: r === g === b everywhere
    expect(pixels[0]).toBe(pixels[1])
    expect(pixels[1]).toBe(pixels[2])
  })

  it('converts colors to Rec.601 luma then stretches', () => {
    // Pure red: luma = 0.299*255 ≈ 76. Pure white: 255.
    // After stretch: red → 0, white → 255.
    const pixels = bufferOf([
      [255, 0, 0],
      [255, 255, 255],
    ])
    grayscaleAndBoostContrast(pixels)
    expect(pixels[0]).toBe(0)
    expect(pixels[4]).toBe(255)
  })

  it('leaves a flat (zero-range) image unchanged', () => {
    const pixels = bufferOf([
      [100, 100, 100],
      [100, 100, 100],
    ])
    grayscaleAndBoostContrast(pixels)
    expect(pixels[0]).toBe(100)
    expect(pixels[4]).toBe(100)
  })

  it('returns the same buffer it was given', () => {
    const pixels = bufferOf([[10, 20, 30]])
    expect(grayscaleAndBoostContrast(pixels)).toBe(pixels)
  })
})

describe('upscaleIfNeeded', () => {
  it('leaves images at or above MIN_UPSCALE_SIDE untouched', () => {
    expect(upscaleIfNeeded(1600, 1200)).toEqual({ width: 1600, height: 1200 })
    expect(upscaleIfNeeded(1500, 1000)).toEqual({ width: 1500, height: 1000 })
  })

  it('upscales small images by up to MAX_UPSCALE_SCALE', () => {
    // 400×300 → scale 2 (2000/400 = 5 would be larger, so the cap wins).
    expect(upscaleIfNeeded(400, 300)).toEqual({ width: 800, height: 600 })
  })

  it('never grows past MAX_SIDE even below the 2× cap', () => {
    // 1200×600 → MAX_SIDE/1200 ≈ 1.67 beats nothing; result hits exactly 2000.
    const { width, height } = upscaleIfNeeded(1200, 600)
    expect(width).toBe(MAX_SIDE)
    expect(height).toBe(1000)
  })

  it('never downscales', () => {
    expect(upscaleIfNeeded(3000, 2000)).toEqual({ width: 3000, height: 2000 })
  })

  it('handles degenerate zero dimensions', () => {
    expect(upscaleIfNeeded(0, 0)).toEqual({ width: 0, height: 0 })
  })
})

describe('medianFilter3x3', () => {
  it('removes isolated speckle noise', () => {
    // 3×3 of 200s with a single black speck in the middle: every window is
    // majority white, so the whole image must come back as 200.
    const pixels = grayBuffer([
      200, 200, 200,
      200, 0, 200,
      200, 200, 200,
    ])
    medianFilter3x3(pixels, 3, 3)
    for (let i = 0; i < pixels.length; i += 4) {
      expect(pixels[i]).toBe(200)
    }
  })

  it('preserves step edges (character strokes survive)', () => {
    // Half black, half white: the median of each clamped window keeps the
    // side its pixel is on, so the edge does not bleed.
    const pixels = grayBuffer([0, 0, 255, 255])
    medianFilter3x3(pixels, 4, 1)
    expect(pixels[0]).toBe(0)
    expect(pixels[4]).toBe(0)
    expect(pixels[8]).toBe(255)
    expect(pixels[12]).toBe(255)
  })

  it('clamps at the edges without crashing on a 1×1 image', () => {
    const pixels = grayBuffer([50])
    medianFilter3x3(pixels, 1, 1)
    expect(pixels[0]).toBe(50)
  })

  it('leaves alpha untouched', () => {
    const pixels = bufferOf([[0, 0, 0]])
    pixels[3] = 123
    medianFilter3x3(pixels, 1, 1)
    expect(pixels[3]).toBe(123)
  })
})

describe('otsuThreshold', () => {
  it('finds a threshold between two clusters', () => {
    // 10 dark pixels (40) and 10 bright pixels (250).
    const pixels = grayBuffer([
      ...Array(10).fill(40),
      ...Array(10).fill(250),
    ])
    const threshold = otsuThreshold(pixels)
    expect(threshold).not.toBeNull()
    expect(threshold!).toBeGreaterThan(40)
    expect(threshold!).toBeLessThan(250)
  })

  it('returns null for a flat histogram', () => {
    expect(otsuThreshold(grayBuffer(Array(16).fill(100)))).toBeNull()
  })

  it('returns null when nearly everything is white (overexposed)', () => {
    const pixels = grayBuffer([
      ...Array(99).fill(255),
      30,
    ])
    expect(otsuThreshold(pixels)).toBeNull()
  })

  it('returns null when nothing is white (dim photo)', () => {
    const pixels = grayBuffer([20, 25, 30, 35, 40, 20, 25, 30, 35, 40])
    expect(otsuThreshold(pixels)).toBeNull()
  })

  it('returns null for an empty buffer', () => {
    expect(otsuThreshold(new Uint8ClampedArray(0))).toBeNull()
  })
})

describe('binarize', () => {
  it('maps pixels at/above the threshold to white and below to black', () => {
    const pixels = grayBuffer([100, 128, 200])
    binarize(pixels, 128)
    expect(pixels[0]).toBe(0) // 100 < 128 → ink
    expect(pixels[4]).toBe(255) // 128 ≥ 128 → paper (boundary goes white)
    expect(pixels[8]).toBe(255) // 200 ≥ 128 → paper
  })

  it('applies the same value to all RGB channels and keeps alpha', () => {
    const pixels = bufferOf([[200, 100, 50]])
    pixels[3] = 77
    binarize(pixels, 128)
    // Only the first (red/gray) channel decides; all RGB get the same value.
    expect([pixels[0], pixels[1], pixels[2]]).toEqual([255, 255, 255])
    expect(pixels[3]).toBe(77)
  })
})

describe('prepareForOcr', () => {
  it('binarizes a well-lit photo into pure ink/paper values', () => {
    // 5×5 sheet: dark 3×3 block in the middle on a white background.
    const values: number[] = []
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        const inBlock = y >= 1 && y <= 3 && x >= 1 && x <= 3
        values.push(inBlock ? 0 : 250)
      }
    }
    const pixels = grayBuffer(values)
    prepareForOcr(pixels, 5, 5)
    for (let i = 0; i < pixels.length; i += 4) {
      expect([0, 255]).toContain(pixels[i])
    }
    // The denoised block still leaves ink, and the sheet still leaves paper.
    const grays = Array.from({ length: pixels.length / 4 }, (_, i) => pixels[i * 4])
    expect(grays).toContain(0)
    expect(grays).toContain(255)
  })

  it('falls back to a contrast stretch on a dim photo (no binarization)', () => {
    // 1×6 dim ramp: nothing reaches the white level, so Otsu bails out and
    // the pixels get stretched to 0–255 instead of crushed to black/white.
    const pixels = grayBuffer([80, 95, 110, 125, 140, 155])
    prepareForOcr(pixels, 6, 1)
    expect(pixels[0]).toBe(0) // darkest → 0
    expect(pixels[20]).toBe(255) // brightest → 255
    // Not binarized: interior values keep their graduated tones.
    // 110 → (110 − 80) × 255 / 75 = 102.
    expect(pixels[8]).toBe(102)
  })
})