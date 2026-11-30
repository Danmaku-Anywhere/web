import { describe, expect, it } from 'vitest'

import { optionalNumberAttribute } from './optionalNumberAttribute'

describe('optionalNumberAttribute', () => {
  it('turns route strings into numbers', () => {
    expect(optionalNumberAttribute('1')).toBe(1)
    expect(optionalNumberAttribute('0')).toBe(0)
  })

  it('keeps numbers as they are', () => {
    expect(optionalNumberAttribute(2)).toBe(2)
  })

  it('leaves a missing or unusable value undefined', () => {
    expect(optionalNumberAttribute(undefined)).toBeUndefined()
    expect(optionalNumberAttribute(null)).toBeUndefined()
    expect(optionalNumberAttribute('')).toBeUndefined()
    expect(optionalNumberAttribute('abc')).toBeUndefined()
  })
})
