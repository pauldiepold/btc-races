<script setup lang="ts">
/** Rückfrage vor dem Ausloggen, gemeinsam für Profil und Benutzermenü. */
defineProps<{
  /** Siehe `AppSheet`. */
  returnFocus?: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const { isPushOn, init: initPush } = usePushNotifications()
// Ohne das weiß `useLogout` nicht, ob es hier etwas abzumelden gibt.
onMounted(() => initPush())

const logout = useLogout()
const toast = useToast()

const loading = ref(false)
const problem = ref('')

// Wie auch immer die Rückfrage zugeht (Button, Zurück, Wischen, Escape, Tipp daneben): Man
// bleibt eingeloggt, solange die Sitzung noch nicht beendet wird.
let cancelled = false
const endingSession = ref(false)

watch(open, (isOpen) => {
  if (isOpen) problem.value = ''
  else cancelled = true
})

// Während des Ausloggens geht Push schon aus. Der Text bleibt so lange stehen, sonst springt das Sheet.
const pushOn = ref(false)
watchEffect(() => {
  if (!loading.value) pushOn.value = isPushOn.value
})
const description = computed(() => [
  pushOn.value && 'Danach bekommst du auf diesem Gerät keine Push-Nachrichten mehr.',
  'Zum Einloggen brauchst du wieder einen Link per E-Mail.',
].filter(Boolean).join(' '))

// Bei Erfolg bleibt die Rückfrage samt Ladezustand stehen, bis die App neu lädt.
async function confirm() {
  if (loading.value) return
  loading.value = true
  problem.value = ''
  cancelled = false
  try {
    const loggedOut = await logout({
      isCancelled: () => cancelled,
      onEndSession: () => { endingSession.value = true },
    })
    if (loggedOut) return
    if (pushOn.value && !isPushOn.value) {
      toast.add({
        title: 'Du bist noch eingeloggt',
        description: 'Push auf diesem Gerät ist aber schon aus. Im Profil unter „Benachrichtigungen“ schaltest du es wieder ein.',
        color: 'neutral',
      })
    }
  }
  catch {
    const message = 'Das hat nicht geklappt, du bist noch eingeloggt. Prüfe deine Verbindung und versuche es noch einmal.'
    if (open.value) problem.value = message
    else toast.add({ title: 'Ausloggen hat nicht geklappt', description: message, color: 'error' })
  }
  loading.value = false
  endingSession.value = false
}
</script>

<template>
  <AppConfirm
    v-model:open="open"
    title="Ausloggen?"
    :description="description"
    confirm-label="Ausloggen"
    cancel-label="Eingeloggt bleiben"
    destructive
    :loading="loading"
    :cancel-disabled="endingSession"
    :return-focus="returnFocus"
    @confirm="confirm"
  >
    <template
      v-if="problem"
      #default
    >
      <p
        role="alert"
        class="mt-2 text-sm font-medium text-(--status-negative)"
      >
        {{ problem }}
      </p>
    </template>
  </AppConfirm>
</template>
