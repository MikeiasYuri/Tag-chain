import { strings, paid, type Lang } from './strings'
import { content, home, writeCity } from './content'
import type { Role } from './types'
import type { Tier } from './look'
import { current, length } from './routes'
import type { Setting, Quality } from './tier'
import { styles, type Style } from './visual/style'
import { musicOn, setMusic } from './audio/control'
import { canVibrate, hapticsOn, setHaptics } from './haptics'
import { resetHints } from './hints'
import { readBest } from './feedback'
const main = document.querySelector('main')!
let lang: Lang = navigator.language.startsWith('uk') ? 'uk' : 'en'
/** The language in use, for the lazy screens. */
export const language = () => lang
/** Set what a tap on a button of the current screen does. */
export function button(selector: string, fn: () => void) {
  main.querySelector<HTMLButtonElement>(selector)!.onclick = fn
}
/** The player steers with a finger. */
export const touch = () => matchMedia('(pointer:coarse)').matches
/** The controls, in one line. */
export function help() {
  const s = strings[lang]
  return touch() ? s.touch : s.help
}
/** Graphics control shown in the menu: the setting, the tier in effect and download state. */
export interface Graphics {
  reason: Quality['reason']
  setting: Setting
  tier: Tier
  failed: boolean
  change: (setting: Setting) => void
  style: Style
  restyle: (style: Style) => void
  /** Another city (content.ts `home`) or other clothes (wear.ts) were chosen: draw the menu anew. */
  redraw: () => void
}
function graphicsControl(g: Graphics) {
  const s = strings[lang]
  const names: Record<Setting, string> = { auto: s.auto, lite: s.lite, medium: s.medium, max: s.max }
  const choices = (['auto', 'lite', 'medium', 'max'] as const).map((k) => {
    const text = k === 'auto' ? `${names.auto} (${names[g.tier]})` : names[k]
    return `<option value="${k}"${k === g.setting ? ' selected' : ''}>${text}</option>`
  })
  const note = g.failed ? ` (${s.photoFailed})` : ''
  // One line under the select, only with what the select does not already say: a tier other than the
  // chosen one, and why (auto choice, frame drops, warning).
  const why = [
    g.setting !== 'auto' && g.setting !== g.tier ? names[g.tier] : '',
    g.setting === 'auto' || g.reason === 'drops' || g.reason === 'warning' ? s[g.reason] : '',
  ].filter(Boolean)
  const reason = why.length ? `<div class="reason">${why.join(' &middot; ')}</div>` : ''
  const looks = styles.map((k) => `<option value="${k}"${k === g.style ? ' selected' : ''}>${s.styles[k]}</option>`)
  return `<label class="gfx">${s.graphics} <select id="tier">${choices.join('')}</select>${note}</label>
    <label class="gfx">${s.style} <select id="style">${looks.join('')}</select></label>${reason}`
}
/** Show download progress (0..1) under the title, or hide it with null. */
export function progress(fraction: number | null) {
  const bar = main.querySelector<HTMLElement>('#load')
  if (!bar) return
  bar.hidden = fraction === null
  bar.querySelector('span')!.style.width = `${Math.round((fraction ?? 0) * 100)}%`
}
/**
 * Full-screen loading screen, shown before the menu and before a run: the title, a progress bar (0..1) with its
 * percentage, and the step being prepared (a key of strings.loadingSteps). Called only while loading, never per frame.
 */
export function loading(fraction: number, step = '') {
  const s = strings[lang]
  if (!main.querySelector('article.loading:not(.boot)')) {
    document.documentElement.lang = lang
    main.innerHTML = `<article class="loading"><h1>${s.first} <em>${s.second}</em></h1><strong>${s.loading}</strong>
      <div id="load"><span></span></div><b class="pct" aria-live="polite"></b><p class="step"></p></article>`
  }
  progress(fraction)
  main.querySelector('.pct')!.textContent = `${Math.floor(fraction * 100)}%`
  main.querySelector('.step')!.textContent = s.loadingSteps[step] ?? ''
}
/** Why the menu is back without a run: it did not start, the opened link was damaged, or the picture was lost for good. */
export type Trouble = 'start' | 'link' | 'graphics'
/** No 3D graphics at all: say so with a way to try again, instead of a loading screen that never ends. */
export function broken() {
  const s = strings[lang]
  document.documentElement.lang = lang
  main.innerHTML = `<article class="loading"><h1>${s.first} <em>${s.second}</em></h1><p>${s.noGraphics}</p>
    <div class="buttons"><button id="reload">${s.reload}</button></div></article>`
  button('#reload', () => location.reload())
}
/** The run stands still while the browser restores a lost picture; the notice goes with the next tick. */
export function restoring() {
  const note = main.querySelector('output')
  if (note) note.textContent = strings[lang].restoring
}
/** The number of the countdown before a run goes on (0 takes it away). Touches the DOM only when it changes. */
export function countdown(n: number) {
  const text = n ? String(n) : ''
  let node = main.querySelector<HTMLElement>('#count')
  if ((node?.textContent ?? '') === text) return
  node?.remove()
  if (!n) return
  // A new node for each number starts its animation again.
  node = document.createElement('div')
  node.id = 'count'
  node.role = 'status'
  node.textContent = text
  main.append(node)
}
/** The menu's settings are open (choosing one builds the menu again). */
let settings = false
/** Role selection. `daily` (streak shown today) adds the daily run button: pressed, the role buttons start the daily run. */
export function menu(start: (role: Role, daily?: boolean) => void, error: Trouble | null = null, graphics?: Graphics, daily?: { streak: number; best: number }) {
  const s = strings[lang]
  document.documentElement.lang = lang
  document.title = s.first + ' ' + s.second + s.dot + s.name
  // Personal bests (set by the result screen), one line under the role buttons once a run has been saved.
  const bests = (['runner', 'chaser'] as const)
    .map((role) => [role === 'runner' ? s.runnerRole : s.chaserRole, readBest(localStorage, role)] as const)
    .filter(([, m]) => m > 0)
    .map(([name, m]) => `${name} ${m} ${s.m}`)
  main.innerHTML = `
    <header><label class="city"><i></i><select id="city" aria-label="${s.city}">${content.themes.all().map((t) => `<option value="${t.id}"${t.id === home.theme ? ' selected' : ''}>${t.name[lang]}</option>`).join('')}</select></label><button id="lang">${s.language}</button></header>
    <section><h1>${s.first} <em>${s.second}</em></h1>
    <strong>${error === 'link' ? s.badLink : error === 'graphics' ? s.lostGraphics : error ? s.error : s.name}</strong><div id="load" hidden><span></span></div></section>
    <footer${settings ? ' class="open"' : ''}><div class="buttons"><button id="runner">${s.runner}</button>
    <button id="chaser">${s.chaser}</button></div>
    <div class="buttons more">${daily ? `<button id="daily" aria-pressed="false">${s.daily}${daily.streak ? s.dot + s.dailyStreak.replace('{n}', String(daily.streak)) : ''}</button>` : ''}<button id="clothes" type="button">${s.wardrobe}</button></div>
    <p class="${bests.length ? 'records' : 'goal'}">${bests.length ? `${s.best}: ${bests.join(' &middot; ')}` : s.goal}</p>
    <button id="gear" type="button" aria-expanded="${settings}">${s.settings}</button>
    <div class="opts"><label><input type="checkbox" id="music" ${musicOn() ? 'checked' : ''}>${s.music}</label>
    ${canVibrate() ? `<label><input type="checkbox" id="haptics" ${hapticsOn() ? 'checked' : ''}>${s.haptics}</label>` : ''}
    <button id="howto" type="button">${s.howto}</button>
    ${graphics ? graphicsControl(graphics) : ''}<p class="ver">v3.1 &middot; ${current}</p></div></footer>`
  button('#clothes', () => void import('./wardrobe').then((m) => m.wardrobe(lang, (changed) => changed && graphics?.redraw()), () => {}))
  button('#lang', () => {
    lang = lang === 'uk' ? 'en' : 'uk'
    menu(start, error, graphics, daily)
  })
  main.querySelector<HTMLSelectElement>('#city')!.onchange = (e) => {
    home.theme = (e.target as HTMLSelectElement).value
    writeCity(localStorage)
    graphics?.redraw()
  }
  const select = main.querySelector<HTMLSelectElement>('#tier')
  if (select && graphics) select.onchange = () => graphics.change(select.value as Setting)
  const look = main.querySelector<HTMLSelectElement>('#style')
  if (look && graphics) look.onchange = () => graphics.restyle(look.value as Style)
  main.querySelector<HTMLInputElement>('#music')!.onchange = (e) => setMusic((e.target as HTMLInputElement).checked)
  const vibration = main.querySelector<HTMLInputElement>('#haptics')
  if (vibration) vibration.onchange = () => setHaptics(vibration.checked)
  const gear = main.querySelector<HTMLButtonElement>('#gear')!
  gear.onclick = () => {
    settings = !settings
    gear.setAttribute('aria-expanded', String(settings))
    main.querySelector('footer')!.classList.toggle('open', settings)
  }
  // How to play: the first-run hints come back in the next run of each role.
  button('#howto', () => {
    resetHints(localStorage)
    const howto = main.querySelector<HTMLButtonElement>('#howto')!
    howto.textContent = s.howtoSet
    howto.disabled = true
  })
  const day = main.querySelector<HTMLButtonElement>('#daily')
  if (day) day.onclick = () => {
    const on = day.getAttribute('aria-pressed') !== 'true'
    day.setAttribute('aria-pressed', String(on))
    if (on) day.textContent = s.dailyPick
    else menu(start, error, graphics, daily)
  }
  for (const role of ['runner', 'chaser'] as const) button('#' + role, () => start(role, day?.getAttribute('aria-pressed') === 'true'))
}
