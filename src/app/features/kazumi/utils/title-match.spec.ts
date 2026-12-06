import { describe, expect, it } from 'vitest'

import { decodeEntities, isSameTitle } from './title-match'

describe('decodeEntities', () => {
  it('decodes named and numeric entities', () => {
    expect(decodeEntities('A &amp; B &#39;C&#x27;')).toBe("A & B 'C'")
  })

  it('leaves unknown entities alone', () => {
    expect(decodeEntities('&bogus;')).toBe('&bogus;')
  })
})

describe('isSameTitle', () => {
  it('ignores spacing, punctuation and width', () => {
    expect(isSameTitle('葬送的芙莉莲', ' 葬送的 芙莉莲 ')).toBe(true)
    expect(isSameTitle('ＳＰＹ×ＦＡＭＩＬＹ', 'spy family')).toBe(true)
  })

  it('treats a season or extra as a different title', () => {
    expect(isSameTitle('葬送的芙莉莲 第二季', '葬送的芙莉莲')).toBe(false)
  })

  it('never matches an empty title', () => {
    expect(isSameTitle('！', '')).toBe(false)
  })
})
