// The player's reduced-motion preference, read live by the view layer (camera feel, speed effects).
let query: MediaQueryList | undefined
/** True while the system asks for reduced motion. One query for the page: a call allocates nothing. */
export function reducedMotion() {
  if (typeof matchMedia === 'undefined') return false
  query ??= matchMedia('(prefers-reduced-motion: reduce)')
  return query.matches
}
