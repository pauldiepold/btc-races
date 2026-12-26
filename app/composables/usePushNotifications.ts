import type { Platform } from '~~/shared/types/platform'
import { needsAppInstalled } from '~~/shared/utils/notification/push-dialog'
import { needsPushNotice } from '~~/shared/utils/notification/push-notice'
import { devicePushState } from '~~/shared/utils/notification/push-state'
import { withTimeout } from '~~/shared/utils/with-timeout'

/** Der Name stammt vom früheren Banner. Er bleibt, sonst käme der Hinweis bei allen wieder, die ihn geschlossen haben. */
const NOTICE_DISMISSED_KEY = 'push-banner-dismissed'

/** So lange darf der Service Worker für eine Auskunft brauchen, sonst gilt Push als aus. */
const READ_TIMEOUT_MS = 3_000
/** Frist je Schritt beim Ein- und Ausschalten. Der Service Worker wird dabei vielleicht erst installiert. */
const CHANGE_TIMEOUT_MS = 10_000

const isSupported = ref(false)
const permission = ref<NotificationPermission>('default')
const isSubscribed = ref(false)
const platform = ref<Platform>('desktop')
const isInstalledPwa = ref(false)
const noticeDismissed = ref(false)
const initialized = ref(false)
/** `true`, sobald Support und Abo feststehen. Vorher sagt `isSubscribed` nichts. */
const isStateKnown = ref(false)

/** idle = kein lokalen Sub / noch nicht re-synct; pending = Reconcile läuft; synced = POST ok; failed = Reconcile gescheitert */
type PushServerSyncStatus = 'idle' | 'pending' | 'synced' | 'failed'
const serverSyncStatus = ref<PushServerSyncStatus>('idle')
/** Push wird gerade ein- oder ausgeschaltet. */
const switching = ref(false)
/** Letzte gelungene Änderung beim Server, je Mal ein neues Objekt. `connected` meldet auch der Abgleich eines schon bekannten Geräts. */
const lastServerChange = shallowRef<{ connected: boolean } | null>(null)

/** `dismissed`: Die Frage des Browsers wurde ohne Antwort geschlossen. Das ist kein Fehler. */
export type PushSubscribeResult = 'subscribed' | 'denied' | 'dismissed' | 'failed'

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const buffer = new ArrayBuffer(raw.length)
  const output = new Uint8Array(buffer)
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i)
  return output
}

function arrayBufferToBase64(buffer: ArrayBuffer | null): string {
  if (!buffer) return ''
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]!)
  return btoa(binary)
}

async function getCurrentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

async function subscribeBrowser(publicKey: string): Promise<PushSubscription> {
  const reg = await navigator.serviceWorker.ready
  return await reg.pushManager.getSubscription() ?? await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
}

function setNoticeDismissed(dismissed: boolean) {
  if (dismissed) localStorage.setItem(NOTICE_DISMISSED_KEY, '1')
  else localStorage.removeItem(NOTICE_DISMISSED_KEY)
  noticeDismissed.value = dismissed
}

async function postSubscriptionToServer(sub: PushSubscription) {
  await $fetch('/api/push/subscribe', {
    method: 'POST',
    timeout: CHANGE_TIMEOUT_MS,
    body: {
      endpoint: sub.endpoint,
      keys: {
        auth: arrayBufferToBase64(sub.getKey('auth')),
        p256dh: arrayBufferToBase64(sub.getKey('p256dh')),
      },
    },
  })
}

/** Einmalig POST, mit optionalem einmaligem Retry (transiente Netz/SW-Fälle) */
async function postSubscriptionWithRetry(sub: PushSubscription) {
  try {
    await postSubscriptionToServer(sub)
  }
  catch {
    await new Promise(r => setTimeout(r, 400))
    await postSubscriptionToServer(sub)
  }
  lastServerChange.value = { connected: true }
}

/** Liest den Zustand vom Browser. Antwortet der Service Worker nicht, gilt Push als aus. */
async function refreshState(): Promise<PushSubscription | null> {
  let sub: PushSubscription | null = null
  if (isSupported.value) {
    permission.value = Notification.permission
    sub = await withTimeout(getCurrentSubscription(), READ_TIMEOUT_MS, 'push state').catch((err) => {
      console.error('[push] Zustand nicht lesbar', err)
      return null
    })
    isSubscribed.value = !!sub
    if (!sub) serverSyncStatus.value = 'idle'
  }
  isStateKnown.value = true
  return sub
}

export function usePushNotifications() {
  const { loggedIn } = useUserSession()

  const isGranted = computed(() => permission.value === 'granted')
  const isDenied = computed(() => permission.value === 'denied')
  /** Dieses Gerät ist angemeldet. Vor `isStateKnown` ohne Aussage. */
  const isPushOn = computed(() => isSubscribed.value && isGranted.value)
  /** Push wird gerade ein- oder ausgeschaltet oder mit dem Server abgeglichen. */
  const isBusy = computed(() => switching.value || serverSyncStatus.value === 'pending')
  const device = computed(() => ({ platform: platform.value, installed: isInstalledPwa.value }))
  const needsInstallFirst = computed(() => needsAppInstalled(device.value))

  const state = computed(() => devicePushState({
    known: isStateKnown.value,
    needsInstall: needsInstallFirst.value,
    supported: isSupported.value,
    denied: isDenied.value,
    busy: isBusy.value,
    granted: isGranted.value,
    subscribed: isSubscribed.value,
    serverMissing: serverSyncStatus.value === 'failed',
  }))

  /** Ob ein Hinweis auf Push nötig ist. */
  const needsNotice = computed(() => needsPushNotice({
    loggedIn: loggedIn.value,
    supported: isSupported.value,
    needsInstall: needsInstallFirst.value,
    subscribed: isSubscribed.value,
    dismissed: noticeDismissed.value,
  }))

  /**
   * Stellt die aktuelle Browser-`PushSubscription` in D1 wieder her, falls es eine gibt.
   * Danach sagt `state`, ob es geklappt hat.
   */
  async function reconcileWithServer() {
    if (isBusy.value) return
    const sub = await refreshState()
    if (!sub || !loggedIn.value || needsInstallFirst.value || switching.value) return

    serverSyncStatus.value = 'pending'
    try {
      await postSubscriptionWithRetry(sub)
      serverSyncStatus.value = 'synced'
    }
    catch {
      serverSyncStatus.value = 'failed'
    }
  }

  /** Zurück in der App, etwa aus den Einstellungen: Dort kann sich alles geändert haben. */
  async function onVisibilityChange() {
    if (document.visibilityState !== 'visible') return
    if (isBusy.value) return
    const subscribedBefore = isSubscribed.value
    const sub = await refreshState()
    if (sub && (!subscribedBefore || serverSyncStatus.value === 'failed')) await reconcileWithServer()
  }

  async function init(options?: { reconcile?: boolean }) {
    if (!import.meta.client) return
    if (!initialized.value) {
      initialized.value = true

      isSupported.value
        = 'Notification' in window
          && 'serviceWorker' in navigator
          && 'PushManager' in window

      platform.value = detectPlatform(navigator.userAgent, navigator.maxTouchPoints)

      const standalone = window.matchMedia('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true
      isInstalledPwa.value = standalone

      noticeDismissed.value = localStorage.getItem(NOTICE_DISMISSED_KEY) === '1'

      // Der Zustand gilt für die ganze App, der Listener bleibt deshalb.
      document.addEventListener('visibilitychange', onVisibilityChange)
    }

    // Das Ein- oder Ausschalten liest den Zustand am Ende selbst.
    if (switching.value) return
    if (options?.reconcile) await reconcileWithServer()
    else await refreshState()
  }

  /**
   * Fragt bei Bedarf den Browser und verbindet das Gerät. Der Hinweis auf Push gilt nicht mehr
   * als geschlossen, sobald der Browser angemeldet ist, auch wenn der Server noch fehlt.
   * Meldungen zeigt der Aufrufer.
   */
  async function subscribe(): Promise<PushSubscribeResult> {
    if (!isSupported.value) return 'failed'
    switching.value = true
    try {
      // Zuerst fragen, noch im Tipp selbst: Nur so ist „abgelehnt“ von „geschlossen“ zu
      // unterscheiden, `pushManager.subscribe()` wirft bei beidem denselben Fehler.
      permission.value = await Notification.requestPermission()
      if (permission.value === 'denied') return 'denied'
      if (permission.value === 'default') return 'dismissed'

      const { publicKey } = await $fetch<{ publicKey: string }>('/api/push/vapid-public-key', { timeout: CHANGE_TIMEOUT_MS })
      if (!publicKey) throw new Error('Kein VAPID-Public-Key konfiguriert')

      const sub = await withTimeout(subscribeBrowser(publicKey), CHANGE_TIMEOUT_MS, 'push subscribe', () => {
        setNoticeDismissed(false)
        void reconcileWithServer()
      })
      setNoticeDismissed(false)
      await postSubscriptionWithRetry(sub)

      isSubscribed.value = true
      serverSyncStatus.value = 'synced'
      return 'subscribed'
    }
    catch (err) {
      console.error('[push] Aktivierung fehlgeschlagen', err)
      // Vielleicht ist der Browser schon angemeldet und nur der Server weiß nichts davon.
      if (await refreshState()) serverSyncStatus.value = 'failed'
      return isDenied.value ? 'denied' : 'failed'
    }
    finally {
      switching.value = false
    }
  }

  /**
   * Meldet nur dieses Gerät ab, die Themen bleiben. `false`, wenn es noch angemeldet sein
   * kann. Mit `dismissNotice` gilt danach auch der Hinweis auf Push als geschlossen.
   * Meldungen zeigt der Aufrufer.
   */
  async function unsubscribe({ dismissNotice = false } = {}): Promise<boolean> {
    if (!isSupported.value) return true

    async function finish(sub: PushSubscription | null) {
      // Ab hier kommt nichts mehr an. Bleibt der Eintrag auf dem Server stehen, löscht ihn
      // der nächste Versand.
      if (sub) {
        await $fetch('/api/push/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint }, timeout: CHANGE_TIMEOUT_MS })
          .then(() => { lastServerChange.value = { connected: false } })
          .catch(err => console.error('[push] Abmelden beim Server fehlgeschlagen', err))
      }
      await refreshState()
      if (dismissNotice && !isSubscribed.value) closeNotice()
      return !isSubscribed.value
    }

    switching.value = true
    try {
      const sub = await withTimeout(getCurrentSubscription(), CHANGE_TIMEOUT_MS, 'push state', () => void refreshState())
      if (sub) await withTimeout(sub.unsubscribe(), CHANGE_TIMEOUT_MS, 'push unsubscribe', () => void finish(sub))
      return await finish(sub)
    }
    catch (err) {
      console.error('[push] Deaktivierung fehlgeschlagen', err)
      await refreshState()
      return false
    }
    finally {
      switching.value = false
    }
  }

  /** Schließt den Hinweis auf Push auf diesem Gerät. */
  function closeNotice() {
    if (import.meta.client) setNoticeDismissed(true)
  }

  /** Nutzbar, wenn lokal alles grün aussieht, die Subscription aber auf dem Server fehlt oder das Reconcile fehlschlug. */
  const isPushChannelAvailable = computed(
    () =>
      isSupported.value
      && isPushOn.value
      && !needsInstallFirst.value
      && serverSyncStatus.value === 'synced',
  )

  return {
    state,
    isDenied,
    isPushOn,
    isInstalledPwa: readonly(isInstalledPwa),
    device,
    needsInstallFirst,
    needsNotice,
    isStateKnown: readonly(isStateKnown),
    isPushChannelAvailable,
    lastServerChange: readonly(lastServerChange),
    init,
    subscribe,
    unsubscribe,
    closeNotice,
    reconcileWithServer,
  }
}
