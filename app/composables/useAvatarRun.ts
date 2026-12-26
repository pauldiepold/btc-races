import type { PendingAvatar } from '~~/shared/types/system'
import { emptyAvatarRun, loadAvatars, UnreadableImageError, type AvatarRun } from '~~/shared/utils/member/avatar-run'

/**
 * Lädt Profilbilder aus Campai, verkleinert sie im Browser und speichert sie. Verlässt man die
 * Seite, hält der Lauf nach dem laufenden Bild an.
 */
export function useAvatarRun() {
  const running = ref(false)
  const stopping = ref(false)
  /** So viele Bilder hat der Lauf vor sich. */
  const total = ref(0)
  /** Stand des laufenden oder letzten Laufs. */
  const run = shallowRef<AvatarRun<PendingAvatar>>(emptyAvatarRun())

  function stop() {
    stopping.value = true
  }
  onBeforeUnmount(stop)

  async function start(people: PendingAvatar[]) {
    if (running.value) return
    running.value = true
    stopping.value = false
    total.value = people.length
    run.value = emptyAvatarRun()
    run.value = await loadAvatars(people, {
      load: loadAvatar,
      isStopped: () => stopping.value,
      onProgress: (progress) => { run.value = progress },
    })
    running.value = false
  }

  return { running, stopping, total, run, start, stop }
}

async function loadAvatar({ id }: PendingAvatar) {
  const image = await $fetch<Blob>(`/api/admin/avatar-proxy/${id}`, { responseType: 'blob' })
  const [small, large] = await Promise.all([resizeToBase64(image, 64, 0.80), resizeToBase64(image, 128, 0.85)])
  await $fetch(`/api/admin/avatar-save/${id}`, { method: 'POST', body: { small, large } })
}

/** JPEG in der Größe `size` × `size`, als Base64 ohne den Vorspann `data:…`. */
async function resizeToBase64(image: Blob, size: number, quality: number): Promise<string> {
  const url = URL.createObjectURL(image)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    canvas.getContext('2d')!.drawImage(img, 0, 0, size, size)
    return canvas.toDataURL('image/jpeg', quality).split(',')[1]!
  }
  catch {
    throw new UnreadableImageError()
  }
  finally {
    URL.revokeObjectURL(url)
  }
}
