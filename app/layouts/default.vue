<!-- „Standard“: Logo-Header, Push-Banner, Footer -->
<template>
  <div>
    <SiteHeader />
    <PushBanner />
    <UMain>
      <slot />
    </UMain>
    <SiteFooter />
  </div>
</template>
