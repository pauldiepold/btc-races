// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    ignores: ['btc-races-v1/**', '.browser/**'],
  },
)
