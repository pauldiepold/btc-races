<script setup lang="ts">
/**
 * Weg zum Login für Gäste der Eventliste: mobil schwebend anstelle der Navigation, am
 * Desktop am unteren Rand der Spalte. Muss dafür direkt in der Spalte liegen, als letztes
 * Element. Den Leerraum am Seitenende (mobil) stellt die Seite ein.
 */
defineProps<{
  /** Der Login steht gerade schon auf der Seite. */
  redundant?: boolean
}>()

const loginTo = useLoginLink()

// Gäste haben keine Navigation, die sonst misst, ob gerade getippt wird.
useNavBarTracking()
const { typing } = useNavBarVisibility()

// Mit der Tabulatortaste angesteuerte Elemente sollen nicht hinter der Leiste landen.
useHead({ htmlAttrs: { class: 'scroll-pb-24' } })
</script>

<template>
  <AppFloating
    :away="typing || redundant"
    class="z-30 px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))] lg:sticky lg:bottom-6 lg:mt-8 lg:px-4"
    :class="redundant ? 'lg:invisible' : ''"
  >
    <section
      aria-label="Login"
      class="floating-surface pointer-events-auto flex h-14 w-full max-w-(--app-column-width) items-center gap-2.5 rounded-full py-[5px] pr-[5px] pl-[18px]"
    >
      <p class="min-w-0 flex-1 text-sm leading-[18px] font-semibold">
        Trainings und Anmeldung für Mitglieder
      </p>
      <UButton
        :to="loginTo"
        label="Einloggen"
        class="h-11 shrink-0 rounded-full px-[18px] text-base font-bold"
        @click.exact="showLoginField"
      />
    </section>
  </AppFloating>
</template>
