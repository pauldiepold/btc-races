/** Neue Session ohne Neuladen der App (Login in der iPhone-App, siehe `link-gesendet.vue`): Eventlisten verwerfen. */
export default defineNuxtPlugin((nuxtApp) => {
  const { session } = useUserSession()
  // `sync`: vor dem Seitenwechsel, der auf den Login folgt.
  watch(() => session.value?.loggedInAt, () => nuxtApp.runWithContext(dropEventLists), { flush: 'sync' })
})
