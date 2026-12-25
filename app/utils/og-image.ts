/** Formate der Link-Vorschau: breit für die meisten Dienste, quadratisch für WhatsApp. Die Reihenfolge zählt, viele nehmen das erste. */
export const OG_IMAGE_SIZES = [
  { key: 'og', width: 1200, height: 630 },
  { key: 'whatsapp', width: 800, height: 800, props: { square: true } },
]
