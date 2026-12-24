<script setup lang="ts">
definePageMeta({ title: 'System', layout: 'subpage' })

useHead({ title: 'System | Berlin Track Club' })

const { user } = useUserSession()
const isSuperuser = computed(() => user.value?.role === 'superuser')
const back = useBackLink({ to: '/profil', label: 'Profil' })
const headingId = useId()
</script>

<template>
  <div>
    <AppTopBar
      title="System"
      large-title
      :back-label="back.label.value"
      :back-to="back.to.value"
      @back="back.goBack"
    />

    <!-- Den Leerraum für Navigation und sicheren Rand bringt app.vue mit. -->
    <UContainer class="max-w-(--app-column-width) space-y-10 pt-4 lg:px-4 lg:pb-14">
      <section aria-label="Sync">
        <AdminSyncPanel />
      </section>

      <section
        v-if="isSuperuser"
        aria-label="Nur für Superuser"
      >
        <AdminSuperuserPanel />
      </section>

      <!-- Zuletzt, weil die Liste alle Mitglieder zeigt. -->
      <section :aria-labelledby="headingId">
        <h2
          :id="headingId"
          class="mb-4 text-sm leading-5 tracking-normal text-muted"
        >
          Profilbilder
        </h2>
        <AdminAvatarProcessor />
      </section>
    </UContainer>
  </div>
</template>
