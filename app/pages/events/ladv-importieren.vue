<script setup lang="ts">
import { ladvImportState, type LadvEventType } from '~~/shared/utils/ladv/ladv-import'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Wettkampf aus LADV', layout: 'subpage', mobileNav: false })
useHead({ title: 'Wettkampf aus LADV | Berlin Track Club' })

const id = useId()
const toast = useToast()
const today = useToday()
const back = useBackLink({ to: '/', label: 'Events' })

const link = ref('')
const eventType = ref<LadvEventType | null>(null)
const { ladvId, lookup, retry, markExisting } = useLadvPreview(link)
const preview = computed(() => lookup.value?.status === 'loaded' ? lookup.value.preview : null)

// Die Wahl galt dem vorigen Wettkampf.
watch(ladvId, () => eventType.value = null, { flush: 'sync' })

const state = computed(() => ladvImportState(
  { link: link.value, lookup: lookup.value, eventType: eventType.value },
  today.value,
))

// Beim Tippen ist der Link bis zuletzt falsch. Der Fehler dazu wartet, bis man das Feld verlässt.
const isTyping = ref(false)
function onInput(event: Event) {
  isTyping.value = !['insertFromPaste', 'insertFromDrop'].includes((event as InputEvent).inputType)
}
const error = computed(() => ladvId.value === null && isTyping.value ? null : state.value.error)

// Bei Erfolg bleibt der Button gesperrt, bis die nächste Seite da ist.
const locked = ref(false)
let left = false
onBeforeUnmount(() => left = true)

/** Ersetzen: Zurück führt vom Event zur Liste, nicht zum Import. */
const openEvent = (eventId: string) => navigateTo(`/${eventId}`, { replace: true })

async function create() {
  let created: { id: string }
  try {
    created = await $fetch('/api/events/ladv-import', {
      method: 'POST',
      body: { url: link.value, eventType: eventType.value },
    })
  }
  catch (err: unknown) {
    locked.value = false
    const { status, data } = err as { status?: number, data?: { data?: { existingEventId?: string } } }
    const existingEventId = data?.data?.existingEventId
    if (status === 409 && existingEventId) {
      markExisting(existingEventId)
      refreshEventLists()
      return
    }
    toast.add({
      title: 'Wettkampf nicht erstellt',
      description: fetchErrorMessage(err, 'Prüfe deine Verbindung und versuche es noch einmal.'),
      color: 'error',
    })
    return
  }
  refreshEventLists()
  if (left) toast.add({ title: 'Wettkampf erstellt', color: 'success' })
  else await openEvent(created.id)
}

async function submit() {
  const { action } = state.value
  if (locked.value || !action) return
  if (action === 'retry') return retry()
  locked.value = true
  if (action === 'create') await create()
  else if (preview.value?.existingEventId) await openEvent(preview.value.existingEventId)
}

/** Schließt die Tastatur. */
function blurField(event: KeyboardEvent) {
  (event.target as HTMLElement).blur()
}
</script>

<template>
  <div>
    <AppTopBar
      title="Wettkampf aus LADV"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />
    <AppFormPage>
      <div class="flex flex-col gap-5">
        <div>
          <label
            :for="`${id}-link`"
            class="mb-2 block text-sm font-semibold text-muted"
          >Link zur Ausschreibung</label>
          <UInput
            :id="`${id}-link`"
            v-model="link"
            type="url"
            :readonly="locked"
            placeholder="https://ladv.de/ausschreibung/…"
            autocomplete="off"
            enterkeyhint="done"
            :aria-invalid="!!error"
            :aria-describedby="`${id}-hint`"
            class="w-full"
            :ui="{ base: 'h-12 px-3 text-base md:text-base ring-(--field-border)' }"
            @input="onInput"
            @blur="isTyping = false"
            @keydown.enter="blurField"
          />
          <div
            :id="`${id}-hint`"
            aria-live="polite"
          >
            <p
              v-if="error"
              class="flex gap-2 pt-2.5 text-sm font-semibold text-(--status-negative)"
            >
              <UIcon
                name="i-ph-warning-circle"
                class="size-5 shrink-0"
              />
              {{ error }}
            </p>
            <p
              v-else-if="!link"
              class="pt-2.5 text-sm text-muted"
            >
              Öffne die Ausschreibung auf
              <a
                href="https://ladv.de"
                target="_blank"
                rel="noopener noreferrer"
                class="font-semibold text-default underline underline-offset-3"
              >ladv.de</a>
              und kopiere die Adresse hierher.
            </p>
          </div>
        </div>

        <!-- Ersetzen: Zurück führt vom Formular zur Liste. -->
        <NuxtLink
          v-if="ladvId === null || (lookup && !preview)"
          to="/events/neu?type=competition"
          replace
          class="-my-2 flex min-h-11 items-center justify-between gap-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-primary"
        >
          <span><span class="font-medium text-muted">Nicht in LADV?</span> Wettkampf selbst anlegen</span>
          <UIcon
            name="i-ph-caret-right"
            class="size-[18px] shrink-0 text-muted"
          />
        </NuxtLink>

        <div v-else>
          <EventLadvPreview
            :preview="preview"
            :today="today"
          />
          <div aria-live="polite">
            <p
              v-if="preview?.existingEventId"
              class="flex gap-2 pt-2.5 text-sm font-semibold"
            >
              <UIcon
                name="i-ph-warning-circle"
                class="size-5 shrink-0"
              />
              Dieser Wettkampf ist schon in der App.
            </p>
          </div>
        </div>

        <EventLadvTypeChoice
          v-if="state.asksEventType"
          v-model="eventType"
          :disabled="locked"
        />
      </div>

      <template
        v-if="state.notifies"
        #notice
      >
        <EventNotifyHint label="Mitglieder werden benachrichtigt." />
      </template>

      <template #footer>
        <UButton
          :label="state.label"
          :loading="locked"
          :disabled="!state.action || locked"
          class="h-12 justify-center px-4 text-base font-bold lg:px-6"
          :class="state.action ? '' : 'disabled:bg-(--ui-border) disabled:text-muted disabled:opacity-100'"
          @click="submit"
        />
      </template>
    </AppFormPage>
  </div>
</template>
