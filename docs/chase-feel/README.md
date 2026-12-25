# Chase camera feel

View layer only: the simulation, recordings and routes are untouched. The reactive chase sound that came with it was
rolled back after a playtest; music and effects are the ones from before.

- `game/src/visual/chasecam.ts`: bank, stride bob, danger lean, trauma shake, punch on a bribe or catch, on every tier.
- Danger is `tension(gap)` in `game/src/feedback.ts`: 0 from 9 m, 1 from 1.5 m, about 0.26 at the start gap.
- `prefers-reduced-motion`: no camera feel at all, a quarter of the speed FOV kick and no speed lines.
- A catch plays on for 0.4 s before the result screen, so its impact is seen.

Captures: medium, 360 x 640, headless Chromium (SwiftShader), `?debug`, the clock paused at the moment. `full-bank.jpg`
and `reduced-bank.jpg` are the same lane change without and with reduced motion; `full-danger.jpg` is the chaser 3.3 m behind.
