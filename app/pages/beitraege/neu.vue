<script setup lang="ts">
import { parseThreadFilter } from '~~/shared/utils/threads/thread-filter'
import { preselectedRoom, writableRooms } from '~~/shared/utils/threads/thread-form'
import { postPath } from '~~/shared/utils/threads/thread-reference'

// Am unteren Rand sitzt der Hauptbutton.
definePageMeta({ title: 'Neuer Beitrag', layout: 'subpage', mobileNav: false })

useHead({ title: 'Neuer Beitrag | Berlin Track Club' })

const route = useRoute()
const { user } = useUserSession()
const back = useBackLink({ to: '/beitraege', label: 'Beiträge' })

const rooms = computed(() => writableRooms(user.value))

const { values, notice, isSending, discard, send } = useThreadDraft({
  roomSlug: preselectedRoom(parseThreadFilter(route.query).room, user.value),
  title: '',
  body: '',
})

const publish = () => send({
  request: () => $fetch('/api/threads', { method: 'POST', body: values }),
  // Ersetzen: Zurück führt vom neuen Beitrag zur Liste, nicht zum Formular.
  leave: async ({ id }) => navigateTo(postPath(id), { replace: true }),
  sentTitle: 'Beitrag veröffentlicht',
  failedTitle: 'Beitrag nicht veröffentlicht',
})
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
      :sending="isSending"
      :submit="publish"
      @discard="discard"
    />
  </div>
</template>
