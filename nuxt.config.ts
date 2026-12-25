import { resolve } from 'node:path'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxthub/core',
    'nuxt-auth-utils',
    'nuxt-email-renderer',
    '@nuxt/fonts',
    'nuxt-og-image',
    '@nuxt/scripts',
    '@nuxtjs/turnstile',
    '@vite-pwa/nuxt',
  ],

  devtools: { enabled: true },

  app: {
    head: {
      title: 'Berlin Track Club',
      link: [
        { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
        { rel: 'icon', href: '/logo-yellow.svg', sizes: 'any', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon-180x180.png' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],

  site: {
    url: process.env.CF_PAGES_URL || 'http://localhost:3000',
  },

  colorMode: {
    preference: 'dark',
  },

  runtimeConfig: {
    campaiApiKeyContacts: '',
    campaiOrgId: '',
    cronToken: '',
    ladvApiKey: '',

    // E-Mail-Konfiguration
    emailProvider: 'local',
    emailAzureString: '',
    emailSenderAddress: '',
    emailTestMode: false,
    emailTestAddress: '',

    // Web Push (VAPID)
    vapidPrivateKey: '',
    vapidSubject: 'mailto:info@btc-races.de',

    turnstile: {
      secretKey: '', // override: NUXT_TURNSTILE_SECRET_KEY
    },
    // Session wird mit einem aus NUXT_APP_SECRET abgeleiteten Key versiegelt (nuxt-auth-utils >= 0.6)
    session: {
      maxAge: 2678400,
    },
    public: {
      siteUrl: process.env.CF_PAGES_URL || 'http://localhost:3000',
      vapidPublicKey: '',
      turnstileSiteKey: '',
      isLive: process.env.CF_PAGES_BRANCH === 'main',
      // Tönt die Kopfleisten (`main.css`): `preview` sind Deploys von `develop` und allen anderen Branches.
      stage: !process.env.CF_PAGES_BRANCH ? 'local' : process.env.CF_PAGES_BRANCH === 'main' ? 'live' : 'preview',
    },
  },

  routeRules: {
    // Schriften und Bilder der E-Mails: Webmail lädt Schriften nur mit CORS-Freigabe.
    '/email/**': { cors: true },
    '/profil/meine-anmeldungen': { redirect: { to: '/anmeldungen', statusCode: 301 } },
    '/meine-anmeldungen': { redirect: { to: '/anmeldungen', statusCode: 301 } },
    '/events': { redirect: '/' },
    // Bis #470 eine eigene Seite. Die Query mit dem Ziel nach dem Login wandert mit.
    '/login': { redirect: '/' },
    '/admin': { redirect: '/admin/ladv-todos' },
    '/admin/sync': { redirect: { to: '/admin/system', statusCode: 301 } },
    '/admin/avatare': { redirect: { to: '/admin/system', statusCode: 301 } },
    '/superuser': { redirect: { to: '/admin/system', statusCode: 301 } },
    '/superuser/members': { redirect: { to: '/admin/mitglieder', statusCode: 301 } },
    '/superuser/notifications': { redirect: { to: '/admin/versand', statusCode: 301 } },
  },

  experimental: {
    // Wann und wie eine Seite gleitet, entscheidet `page-motion.client.ts`.
    viewTransition: true,
  },

  compatibilityDate: '2025-12-29',

  nitro: {
    experimental: {
      tasks: true,
    },
    alias: {
      // ECodeBlock aus nuxt-email-renderer importiert shiki dynamisch und
      // zieht ~200 Sprach-Grammars ins Worker-Bundle. Da wir ECodeBlock
      // nicht verwenden, reicht ein No-Op-Stub.
      shiki: resolve('./server/stubs/shiki.ts'),
    },
  },

  hub: {
    db: {
      dialect: 'sqlite',
      casing: 'snake_case',
    },
    kv: true,
  },
  vite: {
    build: {
      sourcemap: false,
    },
    optimizeDeps: {
      include: [
        '@vue/devtools-core',
        '@vue/devtools-kit',
        'zod',
        '@internationalized/date',
      ],
    },
  },

  typescript: {
    // Nicht auflösbare Komponenten im Template als Typfehler melden. Ohne diese
    // Option rendert Vue einen unbekannten Tag stillschweigend als Custom Element
    // (so fehlte z.B. das Folgen/Stummschalten-Menü, siehe #279).
    appTsConfig: {
      vueCompilerOptions: {
        checkUnknownComponents: true,
      },
    },
  },

  hooks: {
    // Ohne das stünde in jeder Seite mit Chat ein `prefetch` auf die Emoji-Daten. Sie sollen erst
    // mit der Auswahl laden (`useEmojiCatalog`).
    'build:manifest': (manifest) => {
      for (const file of Object.values(manifest)) {
        if (/emojis\.[^/]*json$/.test(file.file)) file.prefetch = false
      }
    },
  },

  eslint: {
    config: {
      stylistic: true,
    },
  },

  fonts: {
    families: [
      { name: 'Raleway', provider: 'google', weights: [400, 500, 600, 700] },
      { name: 'Space Grotesk', provider: 'google', weights: [500, 600, 700] },
      // Nur vom Gerät (`--font-emoji`). Ohne das lüde das Modul die Schrift von Google und lieferte sie aus.
      { name: 'Apple Color Emoji', provider: 'none' },
      { name: 'Segoe UI Emoji', provider: 'none' },
      { name: 'Noto Color Emoji', provider: 'none' },
    ],
  },

  icon: {
    mode: 'css',
    cssLayer: 'base',
    clientBundle: {
      scan: true,
      // Ohne das Paket ihrer Sammlung ließe der Scan sie still weg, und Gäste bekommen sie nicht
      // nachgeladen: `/api/_nuxt_icon` antwortet ohne Session mit 401. So bricht der Build ab.
      // `ph:users-three` (Social) steht nur in `app/utils/event.ts`, dort sucht der Scan nicht.
      icons: ['simple-icons:instagram', 'simple-icons:github', 'ph:users-three'],
    },
    customCollections: [{
      prefix: 'btc',
      dir: './app/assets/icons',
    }],
  },

  ogImage: {
    zeroRuntime: false,
    defaults: {
      cacheMaxAgeSeconds: 60 * 60 * 24,
    },
  },

  pwa: {
    // TS-Service-Worker wird seit @vite-pwa/nuxt v2 per `buildSW` gebaut (Output: sw.js)
    strategies: 'buildSW',
    registerType: 'autoUpdate',
    buildSW: {
      swSrc: 'app/service-worker/sw.ts',
      globPatterns: [],
    },
    manifest: {
      name: 'Berlin Track Club',
      short_name: 'Berlin Track Club',
      description: 'Wettkampf & Trainingsverwaltung des Berlin Track Clubs',
      lang: 'de',
      theme_color: '#09090b',
      // Startbildschirm auf Android, hell wie dunkel derselbe. Gleich dem Hintergrund der Icons, sonst
      // steht das Logo in einem Kasten. Für das iPhone siehe `startup-images.ts`.
      background_color: '#18181b',
      display: 'standalone',
      start_url: '/',
      icons: [
        { src: '/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        { src: '/maskable-icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
        { src: '/pwa-64x64.png', sizes: '64x64', type: 'image/png', purpose: 'any' },
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      ],
      shortcuts: [
        {
          name: 'Wettkämpfe',
          url: '/?art=wettkampf',
          description: 'Alle aktuellen Wettkämpfe',
          icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
        },
        {
          name: 'Meine Anmeldungen',
          url: '/anmeldungen',
          description: 'Eigene Anmeldungen einsehen',
          icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
        },
      ],
    },
    devOptions: {
      enabled: true,
      type: 'module',
    },
  },

})
