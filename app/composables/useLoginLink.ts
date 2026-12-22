import { loginPath } from '~~/shared/utils/login-redirect'

/** Link zum Login, der danach auf die aktuelle Seite zurückführt. */
export function useLoginLink() {
  const route = useRoute()
  return computed(() => loginPath(route))
}
