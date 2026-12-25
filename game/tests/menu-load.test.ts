// What the menu must not wait for or do twice (docs/visual/loading): opponents are made when a run asks for one.
import { expect, it, vi } from 'vitest'
import { current, Route } from '../src/routes'
import { LocalRecordingStore, scriptedRecordings } from '../src/recordings'

const memory = () => {
  const kept = new Map<string, string>()
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }
}

it('opening the page plays no opponent through; a run makes only its own, the same as before', async () => {
  const focus = vi.spyOn(Route.prototype, 'focus')
  const store = new LocalRecordingStore(memory())
  expect(focus).not.toHaveBeenCalled()
  const picked = []
  for (const role of ['runner', 'chaser', 'runner', 'chaser', 'runner'] as const) picked.push(await store.pickOpponent(role, 1000))
  focus.mockRestore()
  const all = scriptedRecordings(false, current),
    chasers = all.filter((r) => r.role === 'chaser'),
    runners = all.filter((r) => r.role === 'runner')
  const plain = (r: object) => ({ ...r, id: '', createdAt: '' })
  expect(picked.map(plain)).toEqual([chasers[0], runners[0], chasers[1], runners[1], chasers[2]].map(plain))
})
