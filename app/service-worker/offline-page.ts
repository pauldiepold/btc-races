/** Laufbahnen wie in `AppHeroPage`. */
const LANES = Array.from({ length: 7 }, (_, index) => {
  const lane = index + 1
  return `<rect x="${172 - lane * 21}" y="${66 - lane * 21}" width="${96 + lane * 42}" height="${168 + lane * 42}" rx="${48 + lane * 21}" opacity="${0.62 - lane * 0.075}"/>`
}).join('')

/** `i-ph-wifi-slash-bold` */
const ICON = 'M216.88 207.93a12 12 0 1 1-17.76 16.14l-51.34-56.47a56.06 56.06 0 0 0-52.71 7.1a12 12 0 0 1-14.14-19.4a79.35 79.35 0 0 1 41.92-15.12l-19.34-21.28a104.2 104.2 0 0 0-40.06 19.55a12 12 0 0 1-14.9-18.81a128.5 128.5 0 0 1 37.06-20.43l-17.31-19a151.1 151.1 0 0 0-36.68 22.28a12 12 0 1 1-15.23-18.58a175.5 175.5 0 0 1 35-22.38L39.12 48.07a12 12 0 1 1 17.76-16.14ZM128 188a16 16 0 1 0 16 16a16 16 0 0 0-16-16m64.55-49.55a12 12 0 0 0 14.9-18.81A127.3 127.3 0 0 0 170 99.05a12 12 0 0 0-7.87 22.67a103.6 103.6 0 0 1 30.42 16.73m47.06-54.54A176.33 176.33 0 0 0 128 44c-3.94 0-7.93.13-11.86.39a12 12 0 1 0 1.59 24c3.4-.23 6.86-.34 10.27-.34a152.24 152.24 0 0 1 96.38 34.46a12 12 0 1 0 15.23-18.55Z'

/**
 * Offline-Seite, sieht aus wie die Fehlerseite (`error.vue` mit `AppHeroPage`). Ohne Netz lädt nichts
 * nach: Stile, Bilder und Skript stehen deshalb hier, die Schrift kommt vom Gerät. Farben und Maße
 * sind Kopien aus `main.css` und `AppHeroPage`, bei Änderungen dort hier nachziehen.
 */
export const OFFLINE_PAGE = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#09090b">
<title>Du bist offline | Berlin Track Club</title>
<style>
:root{color-scheme:dark;--bg:#09090b;--title:#fff;--muted:#9f9fa9;--accent:#ffb700}
:root.light{color-scheme:light;--bg:#fff;--title:#09090b;--muted:#71717b;--accent:#7c3e0b}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);font-family:system-ui,sans-serif;line-height:1.5;-webkit-text-size-adjust:100%}
main{position:relative;max-width:28rem;margin:0 auto;padding:calc(3.25rem + env(safe-area-inset-top)) 1.5rem max(2rem,calc(env(safe-area-inset-bottom) + 1rem));overflow-x:clip;text-align:center}
.hero{position:relative;height:15.5em;font-size:16px;color:var(--accent)}
.lanes{position:absolute;top:0;left:50%;width:27.5em;height:18.75em;transform:translateX(-50%);fill:none;stroke:#ffb700;stroke-width:1.5;-webkit-mask-image:linear-gradient(to bottom,#000 35%,transparent 95%);mask-image:linear-gradient(to bottom,#000 35%,transparent 95%)}
.lanes rect{vector-effect:non-scaling-stroke}
.icon{position:absolute;top:9.375em;left:50%;width:3.5em;height:3.5em;transform:translate(-50%,-50%);fill:currentColor}
h1{position:relative;margin:1.75rem 0 0;color:var(--title);font-size:28px;line-height:1.15;letter-spacing:-.025em}
p{position:relative;margin:.5rem 0 0;color:var(--muted);text-wrap:balance}
button{position:relative;width:100%;height:3rem;margin-top:1.5rem;border:0;border-radius:.375rem;background:#ffb700;color:#09090b;font:inherit;font-weight:700;cursor:pointer}
button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media (max-height:30rem){.hero{font-size:7px}h1,button{margin-top:1rem}}
</style>
<script>
// Einstellung der App (@nuxtjs/color-mode), ohne eine gilt dunkel.
try {
  var mode = localStorage.getItem('nuxt-color-mode')
  if (mode === 'light' || (mode === 'system' && matchMedia('(prefers-color-scheme: light)').matches)) {
    document.documentElement.classList.add('light')
    document.querySelector('meta[name="theme-color"]').content = '#ffffff'
  }
} catch (e) {}
addEventListener('online', function () { location.reload() })
</script>
</head>
<body>
<main>
<div class="hero" aria-hidden="true">
<svg class="lanes" viewBox="0 0 440 300">${LANES}</svg>
<svg class="icon" viewBox="0 0 256 256"><path d="${ICON}"/></svg>
</div>
<h1>Du bist offline</h1>
<p>Sobald du wieder Netz hast, geht es hier weiter.</p>
<button type="button" onclick="location.reload()">Erneut versuchen</button>
</main>
</body>
</html>`
