// What a duel shows: the invitation before it and the live standing during it. A lazy chunk, loaded by a challenge link.
import './duel.css'
import { standing, type Duel, type Standing, type Track } from './duel'
import type { Lang } from './strings'
import { duelWords } from './duel-strings'
import { home } from './content'
import { loadLooks } from './photo'
import { prefetch } from './skins/kit'
import type { Tier } from './look'
import type { Style } from './visual/style'
import type { Bus } from './types'

const main = document.querySelector('main')!

/**
 * The opened link: what to beat, as whom, and one button to start (its tap also lets the browser play sound). With
 * `chase` (duel.ts `pursuit`) the friend's run can also be chased, and that comes first.
 */
export function invite(lang: Lang, duel: Duel, accept: (duel: Duel) => void, menu: () => void, chase?: Duel | null) {
  const s = duelWords(lang)
  document.documentElement.lang = lang
  document.title = s.first + ' ' + s.second + s.dot + s.duel
  const goal = (duel.role === 'runner' && !chase ? s.duelRunner : s.duelChaser).replace('{n}', `<b class="metres">${(chase ?? duel).goal.metres} ${s.m}</b>`)
  main.innerHTML = `<article class="invite"><h1>${s.first} <em>${s.second}</em></h1>
    <strong>${s.duel}${s.dot}${duel.role === 'runner' && !chase ? s.runnerRole : s.chaserRole}</strong>
    <p class="goal">${goal}</p><p>${chase ? s.duelFled.replace('{n}', String(chase.fled)) : duel.mine ? s.duelRecording : s.duelTarget}</p>
    <div class="buttons main"><button id="accept">${chase ? s.duelChase : s.duelAccept}</button></div>
    <div class="buttons more">${chase ? `<button id="run">${s.duelRun}</button>` : ''}<button id="back">${s.duelMenu}</button></div></article>`
  main.querySelector<HTMLButtonElement>('#accept')!.onclick = () => accept(chase ?? duel)
  if (chase) main.querySelector<HTMLButtonElement>('#run')!.onclick = () => accept(duel)
  main.querySelector<HTMLButtonElement>('#back')!.onclick = menu
  main.querySelector<HTMLButtonElement>('#accept')!.focus({ preventScroll: true })
}

/**
 * While the invitation is read, download what the run will ask for (the menu does the same for an ordinary run). Any
 * failure is left to the run's own loading, which reports or replaces it.
 */
export function ahead(tier: Tier, style: Style) {
  const parts: Promise<unknown>[] = [import('./visual/rival')]
  if (style === 'comic') parts.push(import('./visual/comic'))
  if (tier !== 'lite') {
    parts.push(
      loadLooks(home.theme).then((looks) => {
        if (looks.street?.detail) for (const n of ['shops', 'courtyard', 'park', 'underpass']) prefetch(n)
      }),
      import('./visual/hero').then((m) => m.prefetchHeroes(tier)),
      import('./visual/tiles'),
      import('./visual/fleet'),
      import('./visual/pedestrians'),
    )
  }
  for (const p of parts) p.catch(() => {})
}

/** One line in the HUD panel: ahead or behind, and the metres left. Writes to the page only when a number changes. */
export function duelHud(lang: Lang, bus: Bus, duel: Duel, track: Track | null) {
  const s = duelWords(lang)
  const line = document.createElement('div')
  line.id = 'duel'
  line.innerHTML = '<b></b><i></i><span></span>'
  const panel = main.querySelector('aside')!
  panel.append(line)
  panel.classList.add('duel')
  const [gap, bar, left] = line.children as HTMLCollectionOf<HTMLElement>
  const now: Standing = { gap: 0, left: duel.goal.metres, state: 'racing' }
  let shownGap: number | null | undefined, shownLeft: number | undefined, state: string | undefined
  bus.on('distanceChanged', (e) => {
    standing(duel.goal, track, duel.role, e.tick, e.metres, now)
    if (now.left !== shownLeft) {
      shownLeft = now.left
      left.textContent = (now.state === 'racing' ? s.duelLeft : now.state === 'beaten' ? s.duelPast : s.duelLate).replace('{n}', String(Math.abs(now.left)))
      bar.style.setProperty('--p', String(Math.min(1, 1 - now.left / duel.goal.metres)))
    }
    if (now.gap === shownGap && now.state === state) return
    shownGap = now.gap
    state = now.state
    line.className = now.state !== 'racing' ? now.state : now.gap === null || !now.gap ? '' : now.gap > 0 ? 'ahead' : 'behind'
    gap.textContent = now.gap === null || now.state !== 'racing' ? '' : now.gap ? `${now.gap > 0 ? '▲ +' : '▼ −'}${Math.abs(now.gap)} ${s.m}` : s.duelLevel
  })
}
