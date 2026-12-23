/** „Bewegung reduzieren“ ist eingestellt. Nur im Browser aufrufen, jeweils vor der Animation. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
