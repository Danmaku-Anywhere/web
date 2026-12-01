import { describe, expect, it } from 'vitest'

import { extensionReleaseWith, extensionSupports } from './extensionFeatures'

describe('extensionSupports', () => {
  it('needs an installed extension', () => {
    expect(extensionSupports(null, 'kazumiApiMode')).toBe(false)
  })

  it.each([
    ['1.5.0', false],
    ['1.5.0.1858', false],
    ['1.5.0.1859', true],
    ['1.5.0.1918', true],
    ['1.5.1', true],
    ['1.6.0', true],
    ['2.0.0', true],
  ])('API mode Kazumi rules on %s: %s', (version, expected) => {
    expect(extensionSupports(version, 'kazumiApiMode')).toBe(expected)
  })
})

describe('extensionReleaseWith', () => {
  it('names a release that passes the gate', () => {
    const release = extensionReleaseWith('kazumiApiMode')
    expect(release).toBe('1.5.1')
    expect(extensionSupports(release, 'kazumiApiMode')).toBe(true)
  })
})
