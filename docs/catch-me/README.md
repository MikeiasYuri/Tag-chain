# Catch me

A caught runner's result has the button *Catch me*. Whoever opens the link
chases that very run: the recording is the runner ahead, not a figure alongside.

- The link is the runner's duel link as it was (`docs/duel/README.md`): same fields, same payload, same length. Older runner
  links with a recording offer the chase too.
- The invitation has two ways to play: *Chase* (first), and *Run farther*, the duel as before.
- The chase is worked out when the link is opened: `pursuit` in `duel.ts` replays the whole run with its chaser. It is offered
  only if the replay ends with the catch at the metres the link states. About 75 ms for a 5 km run.
- Past the recorded ticks the runner goes on by autopilot, as every recorded opponent does.
- On a touch screen the link opens the share sheet with one line of text; without one, or on a computer, it is copied.

## What has to be beaten

The chaser who made the catch is mostly the autopilot, which misses nothing. Beating its metres outright is out of a player's
reach, so the target leaves room: its metres x 1.2 + 60, rounded up to ten. Share of chases won, 24 streets each, by bots that
skip a share of their moves:

| The runner skips | median run | friend skips 10% | 25% | 40% | 60% |
|---|---:|---:|---:|---:|---:|
| 40% | 1,759 m | 88% | 58% | 38% | 13% |
| 70% | 382 m | 96% | 75% | 67% | 38% |
| 95% | 260 m | 100% | 92% | 83% | 71% |

With no room the best of these is 4%.

`catch-me.webp`: result, invitation, chase, win (390 x 780, Lite, software rendering).

Assumptions: a chase that ends in time counts as a win for the friend; the runner who sent the link learns of it only from the
friend, as there is no server.

Not verified: a phone, the share sheet of a real messenger, people instead of bots.
