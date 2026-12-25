<script setup lang="ts">
/**
 * Seite mit einer einzigen Aussage: Laufbahnen, darin das Zeichen, darunter Titel, Text und im
 * Slot Felder und Buttons (48 px hoch). Das Zeichen ist `sign` (kurzer Text wie „404“), sonst
 * `icon`, sonst das Logo.
 *
 * Bei wenig Höhe (Querformat, offene Tastatur) werden Bahnen und Zeichen kleiner. Ihre Maße
 * stehen deshalb in `em` und hängen an der Schriftgröße der Fläche, 1 em sind sonst 16 px.
 *
 * Die Offline-Seite (`app/service-worker/offline-page.ts`) ist eine Kopie davon: Änderungen dort nachziehen.
 */
const props = defineProps<{
  title: string
  text?: string
  icon?: string
  sign?: string
  /** Begrüßung über weiterem Inhalt derselben Seite, ohne Kopfleiste darüber. */
  above?: boolean
}>()

defineSlots<{ default?: () => unknown }>()

// Die Tastatur verkleinert nur die sichtbare Fläche, `@media (height)` bemerkt sie nicht.
// Steht mehr auf der Seite, zählt sie nur für Felder hier: Bei der Suche in der Liste darunter bleibt alles
// in seiner Größe. Und nicht schon beim Verlassen des Felds, sonst rückt der Button unter dem Finger weg.
const active = ref(!props.above)
const area = useAreaAboveKeyboard(active)

const root = useTemplateRef<HTMLElement>('root')
if (props.above) {
  const onFocusIn = (event: FocusEvent) => {
    active.value = !!root.value?.contains(event.target as Node)
  }
  onMounted(() => document.addEventListener('focusin', onFocusIn))
  onBeforeUnmount(() => document.removeEventListener('focusin', onFocusIn))
}
</script>

<template>
  <!-- `overflow-x-clip`: Die Bahnen sind breiter als ein schmales Handy. -->
  <div
    ref="root"
    class="relative isolate mx-auto w-full max-w-md overflow-x-clip px-6"
    :class="above ? 'max-lg:pt-[env(safe-area-inset-top)]' : ''"
    :style="{ paddingBottom: area && !above ? `${area.bottom}px` : undefined }"
  >
    <div
      class="relative h-[15.5em]"
      :class="area ? 'text-[7px]' : 'text-[16px] [@media(height<30rem)]:text-[7px]'"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 440 300"
        class="absolute top-0 left-1/2 -z-1 h-[18.75em] w-[27.5em] max-w-none -translate-x-1/2 stroke-primary [mask-image:linear-gradient(to_bottom,black_35%,transparent_95%)]"
        fill="none"
      >
        <rect
          v-for="lane in 7"
          :key="lane"
          :x="172 - lane * 21"
          :y="66 - lane * 21"
          :width="96 + lane * 42"
          :height="168 + lane * 42"
          :rx="48 + lane * 21"
          stroke-width="1.5"
          vector-effect="non-scaling-stroke"
          :opacity="0.62 - lane * 0.075"
        />
      </svg>
      <div
        aria-hidden="true"
        class="absolute top-[9.375em] left-1/2 flex -translate-1/2"
      >
        <span
          v-if="sign"
          class="font-display text-[2.75em] leading-none font-bold tracking-tight text-primary"
        >{{ sign }}</span>
        <UIcon
          v-else-if="icon"
          :name="icon"
          class="size-[3.5em] text-primary"
        />
        <UIcon
          v-else
          name="i-btc-logo"
          class="size-[6em] text-yellow-500"
        />
      </div>
    </div>
    <div :class="above ? 'pb-6' : 'pb-[max(2rem,calc(env(safe-area-inset-bottom)+1rem))]'">
      <h1
        class="text-center text-[28px] leading-[1.15] tracking-[-0.025em]"
        :class="area ? 'mt-4' : 'mt-7 [@media(height<30rem)]:mt-4'"
      >
        {{ title }}
      </h1>
      <p
        v-if="text"
        class="mt-2 text-center text-balance wrap-anywhere text-muted"
      >
        {{ text }}
      </p>
      <div
        v-if="$slots.default"
        class="flex flex-col gap-2.5"
        :class="area ? 'mt-4' : 'mt-6 [@media(height<30rem)]:mt-4'"
      >
        <slot />
      </div>
    </div>
  </div>
</template>
