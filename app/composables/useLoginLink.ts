/** Link zum Login, der danach auf die aktuelle Seite zurückführt. */
export function useLoginLink() {
  const route = useRoute()
  return computed(() => `/login?redirect=${encodeURIComponent(route.fullPath)}`)
}
