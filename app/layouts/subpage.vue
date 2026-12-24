<!--
  „Unterseite“: mobil ohne Logo-Header und Footer, die gibt es nur am Desktop.
  Die Seite bringt ihre Kopfleiste (`AppTopBar`) selbst mit, weil Titel und Aktionen ihr gehören.
  `lining-nums`: Raleway setzt sonst Ziffern mit Unterlängen.
-->
<template>
  <div class="lining-nums">
    <SiteHeader class="max-lg:hidden" />
    <UMain class="max-lg:min-h-0">
      <slot />
    </UMain>
    <SiteFooter class="max-lg:hidden" />
  </div>
</template>
