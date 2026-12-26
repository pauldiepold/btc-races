import { vi } from 'vitest'
import { encodeEventId } from '~~/server/utils/sqids'
import { useRuntimeConfig } from './helpers/nuxt-imports'
import { renderEmailComponent } from './helpers/render-email'

// Nuxt-Auto-Imports stubben — Tests laufen im Node-Env ohne Nitro-Runtime.
vi.stubGlobal('useRuntimeConfig', useRuntimeConfig)

vi.stubGlobal('encodeEventId', encodeEventId)

vi.stubGlobal('renderEmailComponent', renderEmailComponent)
