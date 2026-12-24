import { describe, expect, it } from 'vitest'
import { fitWithin, grayscaleAndBoostContrast, nextRotation, rotatedDimensions } from './preprocess'
import type { Rotation } from './preprocess'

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