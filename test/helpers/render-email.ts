import { resolve } from 'node:path'
import type { Component } from 'vue'
import type { RenderOptions } from '../../node_modules/nuxt-email-renderer/dist/runtime/server/utils/render.js'

const TEMPLATES = resolve(import.meta.dirname, '../../app/emails')
const LIBRARY = resolve(import.meta.dirname, '../../node_modules/nuxt-email-renderer/dist/runtime')

const load = async (path: string) => (await import(/* @vite-ignore */ path)).default as Component

async function loadLibrary() {
  const [{ render }, { emailComponentFiles }] = await Promise.all([
    import('../../node_modules/nuxt-email-renderer/dist/runtime/server/utils/render.js'),
    import('../../node_modules/nuxt-email-renderer/dist/runtime/components/index.js'),
  ])
  const components = await Promise.all(Object.entries(emailComponentFiles)
    .map(async ([name, file]) => [name, await load(`${LIBRARY}/components/${file}`)] as const))
  return { render, components: Object.fromEntries(components) }
}

// Erst beim ersten Rendern: Die meisten Tests brauchen das Paket nicht.
let library: ReturnType<typeof loadLibrary> | undefined

/**
 * Ersatz für `renderEmailComponent` aus `nuxt-email-renderer`, mit der echten Vorlage und der
 * Render-Funktion des Pakets. Wirft bei Angaben, die die Vorlage nicht kennt: Vue übergeht sie still.
 */
export async function renderEmailComponent(name: string, props: Record<string, unknown>, options?: RenderOptions) {
  const { render, components } = await (library ??= loadLibrary())
  const template = await load(`${TEMPLATES}/${name}.vue`)

  const declared = Object.keys((template as { props?: object }).props ?? {})
  const unknown = Object.keys(props).filter(key => !declared.includes(key))
  if (unknown.length > 0) throw new Error(`${name} does not know these props: ${unknown.join(', ')}`)

  return render(template, props as never, options, { components })
}
