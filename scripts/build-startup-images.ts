/**
 * Erzeugt `public/startup/*.png`, die Startbildschirme für das iPhone (`shared/data/startup-images.ts`).
 *
 * Aufruf: pnpm startup-images:build (`sharp` kommt über andere Pakete mit)
 */
import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { startupImagePath, STARTUP_SCREENS } from '../shared/data/startup-images.ts'

const root = fileURLToPath(new URL('..', import.meta.url))

/** `--ui-bg` im dunklen Modus und das Gelb des Logos in den App-Icons */
const BACKGROUND = '#09090b'
const LOGO = readFileSync(`${root}app/assets/icons/logo.svg`, 'utf8').replace('currentColor', '#ffb900')
/** Kantenlänge der Logo-Fläche in Punkten */
const LOGO_SIZE = 200

rmSync(`${root}public/startup`, { recursive: true, force: true })
mkdirSync(`${root}public/startup`)

for (const screen of STARTUP_SCREENS) {
  const size = LOGO_SIZE * screen.ratio
  const logo = await sharp(Buffer.from(LOGO), { density: 72 * size / 446.25 }).resize(size, size).png().toBuffer()
  await sharp({
    create: { width: screen.width * screen.ratio, height: screen.height * screen.ratio, channels: 3, background: BACKGROUND },
  })
    .composite([{ input: logo }])
    .png({ palette: true })
    .toFile(`${root}public${startupImagePath(screen)}`)
}
