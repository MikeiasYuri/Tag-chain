import * as T from 'three'
/**
 * Hemisphere sky colour of the max hero rim. `render` copies the live hemisphere sky into it each frame (day and
 * night). The default is the photo rig's sky fill, so the first frame matches before that copy. A file of its own: the
 * renderer needs only this colour at the start, and the human meshes' code (mh.ts, gait.ts) then loads with the heroes.
 */
export const rimColour = new T.Color(0xe2e4ea)
