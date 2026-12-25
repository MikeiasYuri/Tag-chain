import { describe, expect, it } from 'vitest'
import { challengeUrl, parseChallenge } from '../src/challenge'

describe('seed challenges', () => {
  it('builds a relative link and keeps the hosting path without leaking other parameters', () => {
    expect(challengeUrl(12345)).toBe('?challenge=12345')
    expect(challengeUrl(12345, 'chaser', 'https://example.org/game/?debug&tier=lite#part'))
      .toBe('https://example.org/game/?challenge=12345&role=chaser')
    expect(challengeUrl(1, 'runner')).toBe('?challenge=1&role=runner')
  })

  it('round-trips the bounds and accepts either key with unrelated parameters', () => {
    for (const seed of [1, 12345, 999999]) {
      expect(parseChallenge(challengeUrl(seed, 'runner'))).toEqual({ seed })
      expect(parseChallenge('?tier=max&seed=' + seed)).toEqual({ seed })
    }
  })

  it('keeps scripted results card-only and rejects both aliases for reserved seeds', () => {
    for (const seed of [3, 5, 8, 27, 56]) {
      expect(challengeUrl(seed)).toBe('')
      expect(parseChallenge('?seed=' + seed)).toBeNull()
      expect(parseChallenge('?challenge=' + seed)).toBeNull()
    }
  })

  it('rejects invalid numbers, missing, ambiguous and nondecimal inputs', () => {
    for (const seed of [0, -1, 1.5, 1000000, Number.MAX_SAFE_INTEGER + 1, NaN, Infinity])
      expect(challengeUrl(seed)).toBe('')
    for (const raw of ['', '0', '-1', '+1', '1.2', '1e3', '0x10', '1000000', '9007199254740993', 'NaN', '12%0A'])
      expect(parseChallenge('?challenge=' + raw)).toBeNull()
    for (const search of ['', '?role=runner', '?seed=1&seed=2', '?seed=1&challenge=2', '?challenge=1&challenge=1'])
      expect(parseChallenge(search)).toBeNull()
  })
})
