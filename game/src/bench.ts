import { autopilot, steer } from './bot'
import { config } from './config'
import { runSteps } from './loading'
import type { Tier } from './look'
import { Ring, benchStats } from './perf-stats'
import { loadLooks } from './photo'
import { create, load } from './recordings'
import { render } from './render'
import { Route } from './routes'
import { initial, step } from './simulation'

const seed = 50
const seconds = 12

declare global {
  interface Window {
    __TAG_BENCH?: ReturnType<typeof benchStats> & { seed: number; tier: Tier }
  }
}

// Prepare both bots before timing. A slow display samples fewer states along the same path.
function course() {
  const route = new Route(seed, 'city-8')
  const states = [initial()]
  for (let i = 0; i < seconds * config.hz; i++) {
    const state = states[i]
    const runner = steer(state.runner, 'runner', route, state.tick + 1)
    const chaser = autopilot(state, 'chaser', route)
    const next = step(state, route, { runner, chaser }).state
    if (next.result) throw new Error('Benchmark course ended early')
    states.push(next)
  }
  return states
}

/** Run a fixed, warmed scene without player input, saved runs or automatic tier changes. */
export async function start(requested: string | null) {
  const tier: Tier = requested === 'lite' || requested === 'max' ? requested : 'medium'
  const states = course()
  const runner = load(create('runner', undefined, seed))
  const chaser = load(create('chaser', undefined, seed))
  const looks = tier === 'lite' ? undefined : await loadLooks(runner.theme.id)
  if (tier === 'max') await looks?.street?.extras?.()
  const view = render({ runner, chaser }, new Route(seed, 'city-8'), runner.theme, tier, looks)
  const warm = await runSteps(view.steps({ state: states[0], role: 'runner' }), () => {})
  if (!warm.ok) {
    view.dispose()
    throw new Error('Benchmark warm-up failed at ' + warm.failed)
  }

  const ring = new Ring(seconds * 1000)
  let begin = -1, last = 0
  function reset() {
    begin = -1
    ring.clear()
  }
  document.addEventListener('visibilitychange', reset)
  function frame(now: number) {
    if (!document.hidden) {
      if (begin < 0) begin = last = now
      const elapsed = now - begin
      const ms = now - last
      if (ms > 0) ring.push(ms)
      if (elapsed >= seconds * 1000) {
        document.removeEventListener('visibilitychange', reset)
        const result = { ...benchStats(ring), seed, tier } as const
        window.__TAG_BENCH = result
        console.log(JSON.stringify(result))
        view.dispose()
        return
      }
      const tick = elapsed * config.hz / 1000
      const index = Math.floor(tick)
      view.frame(states[index], 'runner', ms / 1000, tick - index)
      last = now
    }
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
