<script setup lang="ts">
import { parseThreadFilter } from '~~/shared/utils/thread-filter'
import { preselectedRoom, writableRooms } from '~~/shared/utils/thread-form'
import { threadPath } from '~~/shared/utils/thread-reference'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Neuer Beitrag', layout: 'subpage', mobileNav: false })

useHead({ title: 'Neuer Beitrag | Berlin Track Club' })

const route = useRoute()
const toast = useToast()
const { user } = useUserSession()
const back = useBackLink({ to: '/beitraege', label: 'Beiträge' })

const rooms = computed(() => writableRooms(user.value?.role))

const { values, notice, discard, send } = useThreadDraft({
  roomSlug: preselectedRoom(parseThreadFilter(route.query).room, user.value?.role),
  title: '',
  body: '',
})

let left = false
onBeforeUnmount(() => {
  left = true
})

async function publish(): Promise<boolean> {
  let id: number
  try {
    ({ id } = await send(() => $fetch('/api/threads', { method: 'POST', body: values })))
  }
  catch (err: unknown) {
    toast.add({
      title: 'Beitrag nicht veröffentlicht',
      description: fetchErrorMessage(err, 'Prüfe deine Verbindung und versuche es noch einmal.'),
      color: 'error',
    })
    return false
  }
  // Wer die Seite während des Sendens verlassen hat, bleibt, wo er ist.
  if (left) toast.add({ title: 'Beitrag veröffentlicht', color: 'success' })
  // Ersetzen: Zurück führt vom neuen Beitrag zur Liste, nicht zum Formular.
  else await navigateTo(threadPath({ id, event: null }), { replace: true })
  return true
}
</script>

<template>
  <div>
    <AppTopBar
      title="Neuer Beitrag"
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />
    <ThreadsThreadForm
      v-model:room-slug="values.roomSlug"
      v-model:title="values.title"
      v-model:body="values.body"
      :rooms="rooms"
      :draft="notice"
      :submit="publish"
      @discard="discard"
    />
  </div>
</template>
