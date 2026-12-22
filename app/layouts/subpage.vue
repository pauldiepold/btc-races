<!--
  „Unterseite“: mobil ohne Logo-Header, Push-Banner und Footer, am Desktop wie „Standard“.
  Die Seite bringt ihre Kopfleiste (`AppTopBar`) selbst mit, weil Titel und Aktionen ihr gehören.
-->
<template>
  <div>
    <SiteHeader class="max-lg:hidden" />
    <div class="max-lg:hidden">
      <PushBanner />
    </div>
    <UMain class="max-lg:min-h-0">
      <slot />
    </UMain>
    <SiteFooter class="max-lg:hidden" />
  </div>
</template>
