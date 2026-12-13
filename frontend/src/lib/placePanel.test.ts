import { describe, expect, it } from 'vitest'
import { placePanel } from './placePanel'

const viewport = { width: 1200, height: 800 }
const box = (top: number, left: number, width = 120, height = 36) => ({
  top,
  bottom: top + height,
  left,
  right: left + width,
  width,
})

describe('placePanel', () => {
  it('opens below the control, left edges lined up, at least as wide as the control', () => {
    expect(
      placePanel({ anchor: box(100, 300), height: 200, width: 80, viewport, align: 'start' })
    ).toEqual({ top: 140, left: 300, width: 120, maxHeight: 200 })
  })

  it('lines up right edges for a row menu', () => {
    expect(
      placePanel({ anchor: box(100, 900, 32), height: 120, width: 232, viewport, align: 'end' })
    ).toEqual({ top: 140, left: 700, width: 232, maxHeight: 120 })
  })

  it('opens upwards when there is no room below', () => {
    const place = placePanel({
      anchor: box(700, 300),
      height: 200,
      width: 200,
      viewport,
      align: 'start',
    })
    expect(place).toEqual({ top: 496, left: 300, width: 200, maxHeight: 200 })
  })

  it('caps the height to the larger side and lets the panel scroll', () => {
    const place = placePanel({
      anchor: box(300, 300),
      height: 1000,
      width: 200,
      viewport: { width: 1200, height: 700 },
      align: 'start',
    })
    // 700 - 336 - 4 - 8 = 352 below; 300 - 4 - 8 = 288 above
    expect(place).toEqual({ top: 340, left: 300, width: 200, maxHeight: 352 })
  })

  it('stays inside the screen sideways on a phone', () => {
    const phone = { width: 390, height: 800 }
    expect(
      placePanel({
        anchor: box(100, 300),
        height: 100,
        width: 220,
        viewport: phone,
        align: 'start',
      }).left
    ).toBe(162)
    expect(
      placePanel({
        anchor: box(100, 4, 32),
        height: 100,
        width: 232,
        viewport: phone,
        align: 'end',
      }).left
    ).toBe(8)
  })

  it('is never wider than the screen', () => {
    expect(
      placePanel({
        anchor: box(100, 10, 370),
        height: 100,
        width: 500,
        viewport: { width: 390, height: 800 },
        align: 'start',
      }).width
    ).toBe(374)
  })
})
