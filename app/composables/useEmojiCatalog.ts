import { readEmojiCatalog, type EmojiData, type EmojiGroup } from '~~/shared/utils/threads/emoji-catalog'

// Vite macht daraus die Adresse einer eigenen Datei, die nicht im Bundle steckt. Ein Import mit
// `?url` ginge nicht: Der Server-Build von Nuxt lässt `shared/` aus und fände ihn nicht.
const dataUrl = () => new URL('../../shared/data/emojis.json', import.meta.url).href

/** Einmal geladen, bleiben die Emojis bis zum Neuladen der App da. Nur im Browser benutzt. */
let loading: Promise<EmojiGroup[]> | null = null

/** Alle Emojis der Auswahl. Lädt mit dem Einhängen; `catalog` ist bis dahin `null`. */
export function useEmojiCatalog() {
  const catalog = shallowRef<EmojiGroup[] | null>(null)
  const failed = ref(false)

  async function load() {
    failed.value = false
    loading ??= $fetch<EmojiData>(dataUrl(), { responseType: 'json', timeout: 15_000 }).then(readEmojiCatalog)
    try {
      catalog.value = await loading
    }
    catch {
      loading = null
      failed.value = true
    }
  }
  onMounted(load)

  return { catalog, failed, load }
}
