# A new street for every run

A reason to play once more. View and matchmaking only; the simulation, the
route sets (`city-16`, `city-17`) and recordings are unchanged, so old recordings and duel links replay as before.

| What | Before | Now | Where |
|---|---|---|---|
| Street of a normal run | the opponent's: one of five, and the same one after every reload; changing roles stayed on the first | a street the role has not run yet: one reply to the player's own recording in the other role, then the scripted streets, then a newly drawn seed (1000 to 999999) | `recordings.ts` `pickOpponent` |
| The same street again | every Retry | the button *Same street* on the result screen | `main.ts` `start(…, again)` |
| Daily run's wallet | the saved one | $1,000 for every runner; the saved wallet is left alone | `daily.ts` `dailyWallet` |
| Result screen | four like buttons, counters at zero | one large Retry, one next goal (cash for the bribe when at most $300 is missing, metres to the best, or a round distance), no zero counters, the catch visible behind | `goals.ts`, `result.ts` (a chunk fetched during the run) |
| Officers and soldiers | dark on dark underground and at night | an edge light by day, more of their own colour in the dark; Classic only, Comic has outlines | `visual/threat.ts` |
| Shared link | bare address | picture and title (`og:` tags, one for all links: the site is static) | `index.html`, `public/share.jpg` |

- 14 runs with changing roles and a reload before each give 7 streets; 8 runs in one role give 8 (`tests/fresh-streets.test.ts`).
- The first runs of a new player keep the tuned streets: 3, 5, 8 as the runner, 56, 27 as the chaser.
- A new street starts a new chain, so the chain number on the result is 1, and 2 after a reply.
- Captures (software rendering): `officers.webp` (before above, now below: day, night, underpass, arcade, station), `result.webp`.
- No new texture, draw call or triangle for the light.

Not verified: a phone, people instead of bots, link previews in real messengers.
