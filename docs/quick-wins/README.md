# Quick improvements

No rule, set or recording changes: old chains and duel links replay as before.

| Change | Before | Now |
|---|---|---|
| Coming back to a run (a call, another tab, a restored picture) | The run went on in the same instant | 3, 2, 1 for 2.4 s; the simulation stands still and swipes wait (`picture.ts` `Countdown`) |
| A person just passed stands between the camera and the player's figure | The figure was hidden | What covers it is drawn see-through, on every tier and in comic (`visual/clear.ts`, `officer.webp`) |
| Lite figures fall | From a standing pose, in one tick | Out of the stride and back into it, like the heroes (`skins/poses.ts` `blendedPose`) |
| Menu on screens up to 720 px high | Buttons over the figures | Sound, vibration and graphics fold behind "Settings"; on its side the three start buttons share a row (`menu.webp`) |
| Unused pictures (`props`, `junction`, `seq-caught-1..3`) | Shipped, never loaded | Removed: 182 KB less on the site |

The see-through part is a screen of dots, not blending: instanced people cannot be sorted, and this way there is no extra
draw call, texture or per-person data. People beside or ahead of the figure stay solid.

`tools/budget.mjs` no longer lists the removed pictures; no limit was changed, and one that comes back fails as unclassified.
The grandmother and woman models stay: the look-dev page (`?lookdev`) draws them, the game never downloads them.

`officer.webp`: top before, bottom after; lite, medium, max, max comic, the same place and tick.

## Full budget check

`tools/budget.mjs` with its runtime part, on this change (set city-13, classic style), the three tiers side by side in a
browser with software rendering. Every size, memory and WebGL limit passes; 50 runs in a row leave no leak.

| | Lite | Medium | Max |
|---|---:|---:|---:|
| Draw calls, peak (limit) | 14 (120) | 31 (120) | 32 (150) |
| Triangles, peak | 11,578 (100,000) | 40,450 (100,000) | 68,850 (180,000) |
| Live textures | 7 (32) | 30 (32) | 33 (48) |
| JS + GPU memory, estimate | 45 MB (150) | 132 MB (256) | 212 MB (640) |
| Kept after 40 more runs | 453 KB (1,024) | 477 KB (1,024) | 457 KB (1,024) |

Start-up bundle 224.4 of 230 KB. Frame time in software rendering is not a phone and is not judged here.

Not checked: a phone; the comic style's own budget (its officer capture ran without errors).
