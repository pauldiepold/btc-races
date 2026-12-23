import { describe, expect, it } from 'vitest'
import { createLatestLoader } from '~~/shared/utils/latest-loader'

/** Anfragen bleiben offen, bis der Test sie beantwortet. */
function setup() {
  const requests: { succeed: (data: string) => void, fail: () => void }[] = []
  const page = { shown: 'initial' }
  const load = createLatestLoader<string>({
    load: () => new Promise((resolve, reject) => {
      requests.push({ succeed: resolve, fail: () => reject(new Error('offline')) })
    }),
    apply: (data) => { page.shown = data },
  })
  return { requests, page, load }
}

describe('createLatestLoader', () => {
  it('applies what was loaded', async () => {
    const { requests, page, load } = setup()
    const loaded = load()
    requests[0]!.succeed('new')
    expect(await loaded).toBe(true)
    expect(page.shown).toBe('new')
  })

  it('keeps the old data and reports it when loading fails', async () => {
    const { requests, page, load } = setup()
    const loaded = load()
    requests[0]!.fail()
    expect(await loaded).toBe(false)
    expect(page.shown).toBe('initial')
  })

  it('never lets an older response replace a newer one', async () => {
    const { requests, page, load } = setup()
    const older = load()
    const newer = load()
    requests[1]!.succeed('newer')
    await newer
    requests[0]!.succeed('older')
    // Die Seite zeigt einen neueren Stand als den angefragten, ist also nicht veraltet.
    expect(await older).toBe(true)
    expect(page.shown).toBe('newer')
  })

  it('counts an older request that fails after a newer one succeeded as up to date', async () => {
    const { requests, page, load } = setup()
    const older = load()
    const newer = load()
    requests[1]!.succeed('newer')
    await newer
    requests[0]!.fail()
    expect(await older).toBe(true)
    expect(page.shown).toBe('newer')
  })

  it('uses an older response as long as the newer one is missing', async () => {
    const { requests, page, load } = setup()
    const older = load()
    const newer = load()
    requests[1]!.fail()
    expect(await newer).toBe(false)
    requests[0]!.succeed('older')
    expect(await older).toBe(true)
    expect(page.shown).toBe('older')
  })

  it('ignores responses to requests from before it was discarded', async () => {
    const { requests, page, load } = setup()
    const loaded = load()
    load.discard()
    page.shown = 'loaded elsewhere since'
    requests[0]!.succeed('outdated')
    // Was jetzt zu sehen ist, wurde erst nach dem Aufruf geladen, ist also nicht veraltet.
    expect(await loaded).toBe(true)
    expect(page.shown).toBe('loaded elsewhere since')
  })

  it('retries after the last attempt failed', async () => {
    const { requests, page, load } = setup()
    const loaded = load()
    requests[0]!.fail()
    await loaded
    const retried = load.retry()
    requests[1]!.succeed('new')
    await retried
    expect(page.shown).toBe('new')
  })

  it('does not retry when nothing failed', async () => {
    const { requests, load } = setup()
    await load.retry()
    expect(requests).toHaveLength(0)
    const loaded = load()
    requests[0]!.succeed('new')
    await loaded
    await load.retry()
    expect(requests).toHaveLength(1)
  })

  it('does not retry while a newer attempt is running', async () => {
    const { requests, load } = setup()
    const loaded = load()
    requests[0]!.fail()
    await loaded
    load.retry()
    load.retry()
    expect(requests).toHaveLength(2)
  })

  it('retries again after a retry failed', async () => {
    const { requests, load } = setup()
    const loaded = load()
    requests[0]!.fail()
    await loaded
    const retried = load.retry()
    requests[1]!.fail()
    await retried
    load.retry()
    expect(requests).toHaveLength(3)
  })

  it('still retries when only an older request succeeded after the failure', async () => {
    const { requests, load } = setup()
    const older = load()
    const newer = load()
    requests[1]!.fail()
    await newer
    requests[0]!.succeed('older')
    await older
    load.retry()
    expect(requests).toHaveLength(3)
  })

  it('still retries when an older request fails last', async () => {
    const { requests, load } = setup()
    const older = load()
    const newer = load()
    requests[1]!.fail()
    await newer
    requests[0]!.fail()
    await older
    load.retry()
    expect(requests).toHaveLength(3)
  })

  it('does not retry for data that was discarded', async () => {
    const { requests, load } = setup()
    const loaded = load()
    requests[0]!.fail()
    await loaded
    load.discard()
    await load.retry()
    expect(requests).toHaveLength(1)
  })
})
