import { describe, expect, it } from 'vitest'
import { createPushDisplay, type PushData, type PushRegistration } from '~~/app/service-worker/show-push'

/** Gerät, das sich wie ein Browser verhält: Gleiche Kennung ersetzt, ohne Kennung stapelt es sich. */
function createDevice() {
  let shown: { title: string, body?: string, tag: string, data: unknown }[] = []
  const alerts: string[] = []
  const registration: PushRegistration = {
    getNotifications: async ({ tag }) => shown.filter(n => n.tag === tag),
    showNotification: async (title, { body, tag = '', data, renotify }) => {
      if (renotify && !tag) throw new TypeError('renotify needs a tag')
      const replaces = tag !== '' && shown.some(n => n.tag === tag)
      if (!replaces || renotify) alerts.push(body ?? '')
      shown = [...shown.filter(n => tag === '' || n.tag !== tag), { title, body, tag, data }]
    },
  }
  const showPush = createPushDisplay(registration)
  return {
    receive: (...pushes: PushData[]) => Promise.all(pushes.map(showPush)),
    swipeAway: () => { shown = [] },
    visible: () => shown.map(n => n.body),
    links: () => shown.map(n => (n.data as { url: string }).url),
    alerts,
  }
}

const comment = (sequence: number, thread = 1): PushData => ({
  title: 'Robin T. in „Parklauf Nord"', body: `Kommentar ${sequence}`, url: `/beitraege/${thread}`, tag: `thread-${thread}`, sequence,
})

describe('pushes on the lock screen', () => {
  it('replaces the older comment of a thread and alerts for each', async () => {
    const device = createDevice()
    await device.receive(comment(1))
    await device.receive(comment(2))
    expect(device.visible()).toEqual(['Kommentar 2'])
    expect(device.alerts).toEqual(['Kommentar 1', 'Kommentar 2'])
  })

  it('keeps comments of different threads apart', async () => {
    const device = createDevice()
    await device.receive(comment(1, 1), comment(2, 2))
    expect(device.visible()).toEqual(['Kommentar 1', 'Kommentar 2'])
  })

  it('keeps the newest comment when an older one arrives late', async () => {
    const device = createDevice()
    await device.receive(comment(2), comment(1))
    expect(device.visible()).toEqual(['Kommentar 2'])
    expect(device.links()).toEqual(['/beitraege/1'])
    expect(device.alerts).toEqual(['Kommentar 2'])

    await device.receive(comment(3))
    expect(device.visible()).toEqual(['Kommentar 3'])
  })

  it('shows a late comment when the newer one is already swiped away', async () => {
    const device = createDevice()
    await device.receive(comment(2))
    device.swipeAway()
    await device.receive(comment(1))
    expect(device.visible()).toEqual(['Kommentar 1'])
  })

  it('stacks messages without a tag', async () => {
    const device = createDevice()
    await device.receive({ title: 'Abgesagt', body: 'A' }, { title: 'Abgesagt', body: 'B' })
    expect(device.visible()).toEqual(['A', 'B'])
    expect(device.links()).toEqual(['/', '/'])
  })

  it('shows the next message after one failed', async () => {
    const shown: string[] = []
    const showPush = createPushDisplay({
      getNotifications: async () => [],
      showNotification: async (title) => {
        if (title === 'kaputt') throw new Error('no permission')
        shown.push(title)
      },
    })
    await expect(showPush({ title: 'kaputt' })).rejects.toThrow('no permission')
    await showPush({})
    expect(shown).toEqual(['BTC Races'])
  })
})
