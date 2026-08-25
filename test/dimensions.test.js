import { describe, it, expect } from 'vitest'
import { calculateTargetDimensions } from '../src/renderer/src/utils/gpuProcessor'

describe('calculateTargetDimensions', () => {
  it('should scale by percentage correctly', () => {
    const res50 = calculateTargetDimensions(1920, 1080, { scalePercent: 50 })
    expect(res50.targetWidth).toBe(960)
    expect(res50.targetHeight).toBe(540)

    const res200 = calculateTargetDimensions(100, 100, { scalePercent: 200 })
    expect(res200.targetWidth).toBe(200)
    expect(res200.targetHeight).toBe(200)
  })

  it('should preserve aspect ratio with width only', () => {
    const res = calculateTargetDimensions(2000, 1000, { width: 1000 })
    expect(res.targetWidth).toBe(1000)
    expect(res.targetHeight).toBe(500)
  })

  it('should preserve aspect ratio with height only', () => {
    const res = calculateTargetDimensions(2000, 1000, { height: 250 })
    expect(res.targetWidth).toBe(500)
    expect(res.targetHeight).toBe(250)
  })

  it('should fit inside bounding box preserving ratio (fit: inside)', () => {
    const res = calculateTargetDimensions(4000, 2000, { width: 1920, height: 1080, fit: 'inside' })
    expect(res.targetWidth).toBe(1920)
    expect(res.targetHeight).toBe(960)
  })

  it('should fill exact bounding box when fit: fill is set', () => {
    const res = calculateTargetDimensions(4000, 2000, { width: 1080, height: 1080, fit: 'fill' })
    expect(res.targetWidth).toBe(1080)
    expect(res.targetHeight).toBe(1080)
  })

  it('should calculate cover crop offsets correctly (fit: cover)', () => {
    const res = calculateTargetDimensions(1000, 500, { width: 400, height: 400, fit: 'cover' })
    expect(res.targetWidth).toBe(400)
    expect(res.targetHeight).toBe(400)
    expect(res.drawWidth).toBe(800)
    expect(res.drawHeight).toBe(400)
    expect(res.offsetX).toBe(-200)
    expect(res.offsetY).toBe(0)
  })

  it('should handle unconstrained options without resizing', () => {
    const res = calculateTargetDimensions(800, 600, {})
    expect(res.targetWidth).toBe(800)
    expect(res.targetHeight).toBe(600)
  })
})
