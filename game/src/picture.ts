/** Longest wait (ms) for the browser to restore a lost WebGL context before the run is given up for the menu. */
export const lostWait = 5000
/** Whether the player can see the run: without a picture nobody can steer, so the simulation stands still. */
export class Picture {
  private since = Infinity
  /** The WebGL context was lost at `now` (ms). A second loss while waiting does not extend the wait. */
  lost(now: number) {
    this.since = Math.min(this.since, now)
  }
  /** The context is back. */
  back() {
    this.since = Infinity
  }
  /** `seen`: play on; `waiting`: stand still; `gone`: it is not coming back. */
  at(now: number): 'seen' | 'waiting' | 'gone' {
    return this.since === Infinity ? 'seen' : now - this.since > lostWait ? 'gone' : 'waiting'
  }
}

/** First number of the countdown after the player comes back to a run. */
export const countFrom = 3
/** How long each number of the countdown shows (ms). */
export const countStep = 800
/** The countdown before a run goes on: the simulation stands still while it shows a number. */
export class Countdown {
  private since = -Infinity
  /** Begin at `now` (ms), again if one is already running. */
  start(now: number) {
    this.since = now
  }
  /** Number to show at `now`: 3, 2, 1, then 0 while the run goes on. */
  at(now: number) {
    return Math.max(0, countFrom - Math.floor(Math.max(0, now - this.since) / countStep))
  }
}
