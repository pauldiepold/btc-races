<script setup lang="ts">
import { guestStart } from '~~/shared/utils/auth/login-redirect'

/** Begrüßung für Gäste über der Liste der kommenden Events, mit dem Login gleich darin. */
const visible = defineModel<boolean>('visible', { required: true })

const route = useRoute()
const start = computed(() => guestStart(route))

const loginForm = useTemplateRef('loginForm')
useLoginField(() => loginForm.value?.focus())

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
      :text="start.text"
    >
      <LoginForm
        ref="loginForm"
        :redirect="start.redirect"
      />
    </AppHeroPage>
  </div>
</template>
