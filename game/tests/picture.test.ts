// A lost WebGL context: the run waits for the picture, plays on when it is back, and is given up after a while. And the countdown when the player comes back.
import { expect, it } from 'vitest'
import { Countdown, Picture, countFrom, countStep, lostWait } from '../src/picture'

it('waits for a lost picture, plays on once it is back, gives up after the limit', () => {
  const p = new Picture()
  expect(p.at(1e9)).toBe('seen')
  p.lost(1000)
  expect(p.at(1000 + lostWait)).toBe('waiting')
  // A second loss during the wait does not start it over.
  p.lost(4000)
  expect(p.at(1001 + lostWait)).toBe('gone')
  p.back()
  expect(p.at(1001 + lostWait)).toBe('seen')
  p.lost(90000)
  expect(p.at(90001)).toBe('waiting')
})

it('counts 3, 2, 1 once the player is back, then lets the run go on', () => {
  const c = new Countdown()
  // Never away: no countdown.
  expect(c.at(0)).toBe(0)
  c.start(5000)
  expect([0, 1, 2, 3].map((k) => c.at(5000 + k * countStep))).toEqual([3, 2, 1, 0])
  // A frame time a little older than the start still shows the first number.
  expect(c.at(4990)).toBe(3)
  // Away again during the countdown: it starts over.
  c.start(5000 + countStep)
  expect(c.at(5000 + countStep)).toBe(countFrom)
  expect(c.at(5000 + 4 * countStep)).toBe(0)
})
