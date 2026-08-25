import { describe, it, expect } from 'vitest'

function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(k))
  const formatted = parseFloat((bytes / Math.pow(k, i)).toFixed(2))
  return `${formatted} ${sizes[i]}`
}

function resolveFormat(ext) {
  const aliases = {
    jpg: 'jpeg',
    tif: 'tiff',
    heic: 'jpeg',
    heif: 'jpeg',
    hif: 'jpeg',
    heics: 'jpeg',
    heifs: 'jpeg',
    svg: 'png'
  }
  const clean = ext.toLowerCase().replace('.', '')
  return aliases[clean] || clean
}

describe('formatBytes', () => {
  it('should format 0 bytes properly', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(null)).toBe('0 B')
  })

  it('should format bytes to KB and MB', () => {
    expect(formatBytes(1024)).toBe('1 KB')
    expect(formatBytes(1048576)).toBe('1 MB')
    expect(formatBytes(5242880)).toBe('5 MB')
  })
})

describe('resolveFormat', () => {
  it('should map aliases to standard formats', () => {
    expect(resolveFormat('jpg')).toBe('jpeg')
    expect(resolveFormat('.heic')).toBe('jpeg')
    expect(resolveFormat('.heif')).toBe('jpeg')
    expect(resolveFormat('tif')).toBe('tiff')
    expect(resolveFormat('webp')).toBe('webp')
    expect(resolveFormat('avif')).toBe('avif')
  })
})
