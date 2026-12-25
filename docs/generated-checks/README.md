# Generated runs and WebGL checks

Three development-only libraries. None of them is in the build, and no rule, set or picture of the game changes.

| Check | Library | Command | When |
|---|---|---|---|
| Every street can be passed; any input keeps the state sound | [fast-check](https://github.com/dubzzz/fast-check) (MIT) | `npm test` (`tests/passable.test.ts`) | Every pull request |
| WebGL errors | [webgl-lint](https://github.com/greggman/webgl-lint) (MIT) | `npm run build && npm run check:webgl` | By hand: locally or the CI job `webgl` |
| Live GPU memory | [webgl-memory](https://github.com/greggman/webgl-memory) (MIT) | the same command | The same |

## Streets

The test follows every way through a stretch of road at once with the game's own `advance`, for a player who changes lane
at most once in 0.2 s and never sprints. It fails when no way is free of hits. It covers whole 30-minute runs, and 40 s
stretches from any section of the normal and the daily set for a player who arrives up to 5 s early or 20 s late.

The cases are the same on every run. To look at others:

    PASSABLE_SEED=2 PASSABLE_RUNS=9000 npx vitest run tests/passable.test.ts -t "every stretch"

A failure prints the smallest case that still fails: seed, role, section and lateness.

It shows that a way exists, not that a person sees it in time.

## WebGL

`tools/check-webgl.mjs` plays a run from the menu to the result screen on every tier and style and draws every section type
on the way. It fails on any WebGL or page error, on a peak above the tier's texture allowance in `tools/budget.mjs`, and on
memory that stays after the run. The numbers are what the game asks for; a phone's driver may use more.
