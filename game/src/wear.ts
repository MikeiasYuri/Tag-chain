import { content, defaults } from './content'
import type { Role, Slot } from './types'

/**
 * What each role wears, chosen in the wardrobe (wardrobe.ts) or put on when a goal opens it (goals.ts). View only: it is
 * stamped on the player's own recordings as their cosmetics, and no course or rule reads it.
 */
type Outfit = Partial<Record<Slot, string>>
/** Where the choice is kept: `{runner: {outfit, cap}, chaser: {outfit}}`, registry ids. */
export const wearKey = 'tag-chain.wear.v1'
function read(storage: Pick<Storage, 'getItem'> | undefined): Partial<Record<Role, Outfit>> {
  try {
    const all: unknown = JSON.parse(storage?.getItem(wearKey) ?? 'null')
    return all && typeof all === 'object' ? all : {}
  } catch {
    return {}
  }
}
/** The role's whole loadout: the chosen pieces that still exist, the usual ones for the rest. */
export function worn(storage: Pick<Storage, 'getItem'> | undefined, role: Role): Record<Slot, string> {
  const out = { ...defaults }
  const mine = read(storage)[role] ?? {}
  for (const piece of content.cosmetics.all()) if (piece.role === role && mine[piece.slot] === piece.id) out[piece.slot] = piece.id
  return out
}
/** Put a piece on; `id` left out goes back to the usual one of that slot. */
export function wear(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined, role: Role, slot: Slot, id = defaults[slot]) {
  const all = read(storage)
  try {
    storage?.setItem(wearKey, JSON.stringify({ ...all, [role]: { ...all[role], [slot]: id } }))
  } catch {}
}
