/**
 * Startbildschirm der installierten App auf dem iPhone: ein Bild je Displaygröße, genau passend,
 * sonst zeigt iOS keins. Immer dunkel wie die App ohne eigene Auswahl, denn iOS kennt nur die
 * Einstellung des Systems, nicht die der App. Neue Größe: hier eintragen, dann `pnpm startup-images:build`.
 */
export const STARTUP_SCREENS = [
  { width: 375, height: 667, ratio: 2 }, // 8, SE (2. und 3. Generation)
  { width: 414, height: 736, ratio: 3 }, // 8 Plus
  { width: 375, height: 812, ratio: 3 }, // X, XS, 11 Pro, 12 mini, 13 mini
  { width: 414, height: 896, ratio: 2 }, // XR, 11
  { width: 414, height: 896, ratio: 3 }, // XS Max, 11 Pro Max
  { width: 390, height: 844, ratio: 3 }, // 12, 13, 14, 16e
  { width: 428, height: 926, ratio: 3 }, // 12 bis 13 Pro Max, 14 Plus
  { width: 393, height: 852, ratio: 3 }, // 14 Pro, 15, 16
  { width: 430, height: 932, ratio: 3 }, // 14 Pro Max, 15 und 16 Plus
  { width: 402, height: 874, ratio: 3 }, // 16 Pro, 17
  { width: 420, height: 912, ratio: 3 }, // Air
  { width: 440, height: 956, ratio: 3 }, // 16 und 17 Pro Max
] as const

export type StartupScreen = (typeof STARTUP_SCREENS)[number]

export const startupImagePath = ({ width, height, ratio }: StartupScreen) =>
  `/startup/${width * ratio}x${height * ratio}.png`
