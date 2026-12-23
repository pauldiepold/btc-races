<!-- Platzhalter in der Größe von `MyNextRegistration` mit einzeiligem Namen, Zeit und Ort -->
<template>
  <div aria-hidden="true">
    <div class="flex h-8.5 items-center px-4 pt-3.5">
      <USkeleton class="h-3 w-22 rounded-sm" />
    </div>
    <div class="flex gap-3.5 border-b border-accented px-4 pt-3 pb-5">
      <USkeleton class="h-15.25 w-15 shrink-0" />
      <div class="min-w-0 flex-1">
        <div class="flex h-6.5 items-center">
          <USkeleton class="h-4.5 w-[64%] rounded-sm" />
        </div>
        <div class="mt-1 flex h-5.25 items-center">
          <USkeleton class="h-3 w-[52%] rounded-sm" />
        </div>
        <div class="flex h-5.25 items-center">
          <USkeleton class="h-3 w-[40%] rounded-sm" />
        </div>
      </div>
    </div>
  </div>
</template>
