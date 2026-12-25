import type * as T from 'three'

/** Visual style: the released look, or the cel-shaded comic one (visual/comic.ts, its own chunk). */
export type Style = 'classic' | 'comic'
/** Storage key of the style setting. */
export const styleKey = 'tag-chain.style'
export const styles: readonly Style[] = ['classic', 'comic']
const known = (v: string | null | undefined): v is Style => styles.includes(v as Style)

/** Read the persisted style. A `?style=` URL parameter wins for this page load only. */
export function readStyle(storage: Pick<Storage, 'getItem'> | undefined, search = ''): Style {
  const fromUrl = new URLSearchParams(search).get('style')
  if (known(fromUrl)) return fromUrl
  try {
    const stored = storage?.getItem(styleKey)
    return known(stored) ? stored : 'classic'
  } catch {
    return 'classic'
  }
}
/** Persist the style. Storage failures are ignored: the choice then lasts for this page load. */
export function writeStyle(storage: Pick<Storage, 'setItem'> | undefined, style: Style) {
  try {
    storage?.setItem(styleKey, style)
  } catch {
    // Private mode or quota: keep the in-memory choice.
  }
}

/**
 * Last word on the shaders of the street tiles (tiles.ts), whose surfaces sample their maps in code of their own
 * instead of three's chunks. Unset in classic, so those shaders stay byte for byte the released ones.
 */
export const seam: { shader?: (s: Parameters<T.Material['onBeforeCompile']>[0]) => void } = {}
