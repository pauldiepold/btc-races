<script setup lang="ts">
/** „So funktioniert’s“ für Gäste, im Raster der Eventliste. */
const headingId = useId()

const STEPS = [
  { title: 'Event auswählen', text: 'Stöbere durch die anstehenden Wettkämpfe.' },
  { title: 'Anmelden', text: 'Deine Anmeldung zu meldepflichtigen Wettkämpfen landet direkt bei den Coaches.' },
  { title: 'Starten', text: 'Die Coaches kümmern sich um die LADV-Meldung und du wirst per E-Mail informiert.' },
]
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="pt-7 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] lg:px-4"
  >
    <h2
      :id="headingId"
      class="mb-3.5 text-xl leading-[1.35] font-semibold tracking-[-0.02em] text-default"
    >
      So funktioniert’s
    </h2>
    <!-- `role`: Safari liest Listen ohne Aufzählungszeichen sonst nicht als Liste vor. -->
    <ol
      role="list"
      class="flex flex-col gap-4"
    >
      <li
        v-for="(step, index) in STEPS"
        :key="step.title"
        class="flex gap-3.5"
      >
        <span
          aria-hidden="true"
          class="w-[34px] shrink-0 text-center font-display text-2xl leading-7 font-bold text-muted"
        >{{ index + 1 }}</span>
        <div>
          <p class="leading-7 font-semibold">
            {{ step.title }}
          </p>
          <p class="text-sm leading-5 text-muted">
            {{ step.text }}
          </p>
        </div>
      </li>
    </ol>
  </section>
</template>
