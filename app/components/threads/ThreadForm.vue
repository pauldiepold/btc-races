<script setup lang="ts">
import type { RoomSlug } from '~~/shared/types/threads'
import { isAnnouncementRoom, roomTitle, type Room } from '~~/shared/utils/rooms'
import { THREAD_TITLE_MAX_LENGTH, threadFormAction, type ThreadText } from '~~/shared/utils/thread-form'

/** Raum, Titel und Text eines Beitrags mit festem Hauptbutton. */
const props = defineProps<{
  /** Räume zur Auswahl, nur beim Schreiben. */
  rooms?: readonly Room[]
  /** Gespeicherter Stand beim Bearbeiten. Der Raum steht dann fest. */
  saved?: ThreadText
  /** Wiederhergestellter Entwurf. `isOutdated`: Der Beitrag wurde seitdem geändert. */
  draft?: { label: string, isOutdated: boolean } | null
  /** Der Text ist unterwegs, auch von einem früheren Besuch der Seite: Alles ist gesperrt. */
  sending?: boolean
  /**
   * Speichert und führt weiter. `false`, wenn das nicht geklappt hat: Dann bleibt alles stehen,
   * und der Button ist wieder frei. Den Fehler meldet der Aufrufer.
   */
  submit: () => Promise<boolean>
}>()

const emit = defineEmits<{ discard: [] }>()

const roomSlug = defineModel<RoomSlug | null>('roomSlug', { required: true })
const title = defineModel<string>('title', { required: true })
const body = defineModel<string>('body', { required: true })

const id = useId()
const bodyField = useTemplateRef('bodyField')
const fields = useTemplateRef<HTMLElement>('fields')

const action = computed(() => threadFormAction({ roomSlug: roomSlug.value, title: title.value, body: body.value }, props.saved))
const isAnnouncement = computed(() => !!roomSlug.value && isAnnouncementRoom(roomSlug.value))

// Bei Erfolg bleibt der Button gesperrt, bis die nächste Seite da ist. Ein zweiter Tipp
// veröffentlichte sonst noch einmal.
const submitting = ref(false)
const locked = computed(() => submitting.value || props.sending)

async function send() {
  if (locked.value || action.value.disabled) return
  submitting.value = true
  // Safari meldet sonst kein `focusout`, wenn das Feld mit der Seite verschwindet.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  if (!await props.submit()) submitting.value = false
}

function discard() {
  // Der Button verschwindet. Der Fokus bleibt am Formular, ohne die Tastatur zu öffnen.
  fields.value?.focus({ preventScroll: true })
  emit('discard')
}

/** Enter im Titel führt zum Text. Auf dem Handy heißt die Taste „Weiter“. */
function onTitleEnter(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  bodyField.value?.focus()
}
</script>

<template>
  <AppFormPage>
    <div
      ref="fields"
      tabindex="-1"
      class="flex flex-col gap-5 outline-none"
    >
      <div
        v-if="draft"
        class="-my-2 flex min-h-11 items-center justify-between gap-3 text-sm"
      >
        <div>
          <p class="text-muted">
            {{ draft.label }}
          </p>
          <p
            v-if="draft.isOutdated"
            role="status"
            class="font-semibold text-(--status-tentative)"
          >
            Der Beitrag wurde inzwischen geändert
          </p>
        </div>
        <UButton
          label="Verwerfen"
          aria-label="Entwurf verwerfen"
          color="neutral"
          variant="link"
          :disabled="locked"
          class="h-11 shrink-0 px-0 text-sm font-bold text-default"
          @click="discard"
        />
      </div>
      <div v-if="saved && roomSlug">
        <p class="mb-2 text-sm font-semibold text-muted">
          Raum
        </p>
        <p class="font-semibold">
          {{ roomTitle(roomSlug) }}
        </p>
        <p
          v-if="isAnnouncement"
          class="mt-2.5 text-sm text-muted"
        >
          Mitglieder werden nicht erneut benachrichtigt.
        </p>
      </div>
      <div
        v-else
        role="group"
        :aria-labelledby="`${id}-room`"
      >
        <p
          :id="`${id}-room`"
          class="mb-2 text-sm font-semibold text-muted"
        >
          Raum
        </p>
        <div class="flex flex-wrap gap-2">
          <UButton
            v-for="room in rooms"
            :key="room.slug"
            :label="room.title"
            :icon="isAnnouncementRoom(room.slug) ? 'i-ph-megaphone' : undefined"
            :aria-pressed="roomSlug === room.slug"
            :disabled="locked"
            color="neutral"
            variant="outline"
            class="h-11 flex-1 justify-center px-1.5 text-base font-semibold"
            :class="[
              isAnnouncementRoom(room.slug) ? 'basis-full' : '',
              roomSlug === room.slug
                ? 'bg-(--accent-bg) text-(--accent-text) ring-primary hover:bg-(--accent-bg) active:bg-(--accent-bg)'
                : 'bg-transparent',
            ]"
            @click="roomSlug = room.slug"
          />
        </div>
        <div aria-live="polite">
          <p
            v-if="isAnnouncement"
            class="mt-2.5 flex gap-2 text-sm font-semibold text-(--status-tentative)"
          >
            <UIcon
              name="i-ph-warning-circle"
              class="size-5 shrink-0"
            />
            Geht per Push und E-Mail an alle Mitglieder.
          </p>
        </div>
      </div>

      <div>
        <label
          :for="`${id}-title`"
          class="mb-2 block text-sm font-semibold text-muted"
        >Titel</label>
        <UInput
          :id="`${id}-title`"
          v-model="title"
          :maxlength="THREAD_TITLE_MAX_LENGTH"
          :readonly="locked"
          placeholder="Worum geht es?"
          autocomplete="off"
          enterkeyhint="next"
          class="w-full"
          :ui="{ base: 'h-12 px-3 text-base md:text-base ring-(--field-border)' }"
          @keydown.enter="onTitleEnter"
        />
      </div>

      <div>
        <label
          :for="`${id}-body`"
          class="mb-2 block text-sm font-semibold text-muted"
        >Text</label>
        <AppGrowingTextarea
          :id="`${id}-body`"
          ref="bodyField"
          v-model="body"
          :readonly="locked"
          placeholder="Schreib deinen Beitrag …"
          :aria-describedby="`${id}-hint`"
          class="min-h-50 w-full"
        />
        <p
          :id="`${id}-hint`"
          class="mt-2.5 text-sm text-muted"
        >
          Fett mit **Sternchen**, Listen mit „- “ am Zeilenanfang.
        </p>
      </div>
    </div>

    <template #footer>
      <UButton
        :label="action.label"
        :loading="locked"
        :disabled="action.disabled || locked"
        class="h-12 justify-center px-4 text-base font-bold lg:px-6"
        :class="action.disabled ? 'disabled:bg-(--ui-border) disabled:text-muted disabled:opacity-100' : ''"
        @click="send"
      />
    </template>
  </AppFormPage>
</template>
