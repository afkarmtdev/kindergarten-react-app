import { describe, test, expect } from 'vitest'
import { csvCell, toCsv } from './csv'

describe('csvCell', () => {
  test('leaves plain values alone and blanks null/undefined', () => {
    expect(csvCell('Aisyah')).toBe('Aisyah')
    expect(csvCell(42)).toBe('42')
    expect(csvCell(null)).toBe('')
    expect(csvCell(undefined)).toBe('')
  })

  test('quotes commas, quotes and line breaks', () => {
    expect(csvCell('Lim, Wei Jie')).toBe('"Lim, Wei Jie"')
    expect(csvCell('the "Melur" class')).toBe('"the ""Melur"" class"')
    expect(csvCell('line 1\nline 2')).toBe('"line 1\nline 2"')
  })
})

describe('toCsv', () => {
  test('writes a BOM, a header row and CRLF line breaks', () => {
    expect(
      toCsv(
        ['Name', 'Age'],
        [
          ['Ali', 5],
          ['Siti, Nur', null],
        ]
      )
    ).toBe('﻿Name,Age\r\nAli,5\r\n"Siti, Nur",')
  })
})
