<script setup lang="ts">
import { safeRedirectPath } from '~~/shared/utils/login-redirect'

/** Begrüßung für Gäste über der Liste der kommenden Events, mit dem Login gleich darin. */
const visible = defineModel<boolean>('visible', { required: true })

const route = useRoute()
/** Gesetzte Filter gelten nach dem Login weiter. */
const redirect = computed(() => route.fullPath === '/' ? undefined : safeRedirectPath(route.fullPath))

const root = useTemplateRef('root')
let observer: IntersectionObserver | null = null
onMounted(() => {
  // Unter der klebenden Kopfleiste zählt er als weg.
  observer = new IntersectionObserver((entries) => {
    visible.value = entries.at(-1)!.isIntersecting
  }, { rootMargin: '-64px 0px 0px' })
  observer.observe(root.value!)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <div ref="root">
    <AppHeroPage
      above
      title="Berlin Track Club"
      text="Trainings, Wettkämpfe und Anmeldungen für unsere Mitglieder."
    >
      <LoginForm :redirect="redirect" />
    </AppHeroPage>
  </div>
</template>
