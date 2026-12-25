import { lvivFronts } from '../visual/fronts'
import { cityLook } from './kyiv'
/**
 * Lviv: its own houses, skyline and setts (tools/make-lviv.mjs); everything else is shared with Kyiv. Its towers
 * stand along the road ahead, so the air is clearer than Kyiv's. */
export const load = () => cityLook('lviv-facades', 'lviv-skyline', 'lviv-setts', [34, 118, 136], lvivFronts)
