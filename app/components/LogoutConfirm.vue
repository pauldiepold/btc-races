<script setup lang="ts">
/** Rückfrage vor dem Ausloggen, gemeinsam für Profil und Benutzermenü. */
defineProps<{
  /** Siehe `AppSheet`. */
  returnFocus?: () => HTMLElement | null | undefined
}>()

const open = defineModel<boolean>('open', { default: false })

const { isSubscribed, isGranted, init: initPush } = usePushNotifications()
// Ohne das weiß `useLogout` nicht, ob es hier etwas abzumelden gibt.
onMounted(() => initPush())

const logout = useLogout()
const toast = useToast()

const loading = ref(false)
const problem = ref('')

watch(open, (isOpen) => {
  if (isOpen) problem.value = ''
})

// Während des Ausloggens geht Push schon aus. Der Text bleibt so lange stehen, sonst springt das Sheet.
const pushOn = ref(false)
watchEffect(() => {
  if (!loading.value) pushOn.value = isSubscribed.value && isGranted.value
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
  try {
    await logout()
  }
  catch {
    const message = 'Das hat nicht geklappt, du bist noch eingeloggt. Prüfe deine Verbindung und versuche es noch einmal.'
    if (open.value) problem.value = message
    else toast.add({ title: 'Ausloggen hat nicht geklappt', description: message, color: 'error' })
    loading.value = false
  }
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
