<script setup lang="ts">
import { useRuntimeConfig } from '#imports'
import EmailButton from './EmailButton.vue'
import { COLOR, FONT, FONT_DISPLAY } from './styles'

/**
 * Rahmen jeder E-Mail: schwarzer Kopf mit Laufbahnen, Titel, Text und Button, darunter der helle
 * Inhalt. Es gibt keine dunkle Fassung, manche Mailprogramme färben selbst um.
 */

// Was eine Vorlage nicht als Prop kennt (z. B. `eventId`), landet sonst als Attribut an `<html>`.
defineOptions({ inheritAttrs: false })

const { quiet = false } = defineProps<{
  /** Kopfbild `public/email/<image>.png`. Die Dateien bleiben liegen: Alte E-Mails laden sie weiter von dort. */
  image: string
  title: string
  /** Steht unter dem Titel und als Vorschau im Posteingang */
  intro: string
  buttonText: string
  buttonHref?: string
  /** Button nur als Umriss, für Absagen */
  quiet?: boolean
  /** Erste Zeile der Fußzeile statt des Links zu den Benachrichtigungen */
  footnote?: string
}>()

const { siteUrl } = useRuntimeConfig().public

// `@media screen` hält die Schriften von Outlook fern, das sonst Times statt Arial nimmt.
const css = `
body { margin: 0; }
.markdown > :first-child { margin-top: 0; }
.markdown > :last-child { margin-bottom: 0; }
.markdown a { color: inherit; }
@media screen {
  @font-face { font-family: 'Raleway'; font-weight: 100 900; src: url(${siteUrl}/email/raleway.woff2) format('woff2'); }
  @font-face { font-family: 'Space Grotesk'; font-weight: 300 700; src: url(${siteUrl}/email/space-grotesk.woff2) format('woff2'); }
}
@media screen and (min-width: 600px) {
  .page { padding: 32px 0 !important; }
}`

// Outlook am Handy macht aus Schwarz ein Grau, Bilder lässt es in Ruhe. `data-ogsb` setzt nur Outlook:
// Gmail auf dem iPhone kehrt auch die weiße Schrift um, sie wäre auf dem Bild unlesbar. Eigener
// Block, weil Gmail einen Block mit `url()` ganz verwerfen kann.
const outlookCss = `
.head[data-ogsb], [data-ogsb] .head { background-image: url('${siteUrl}/email/schwarz.png') !important; }`

const styles = {
  body: { margin: '0', padding: '0', backgroundColor: COLOR.page },
  container: { maxWidth: '560px', margin: '0 auto', backgroundColor: COLOR.white },
  // Das Kopfbild ist durchsichtig: Dunkle Ansichten färben die Fläche um, sonst entstünde eine Kante.
  head: { paddingBottom: '28px', backgroundColor: COLOR.black, textAlign: 'center' as const },
  image: { width: '100%', height: 'auto' },
  headText: { padding: '4px 24px 0' },
  title: {
    margin: '0',
    color: COLOR.white,
    fontFamily: FONT_DISPLAY,
    fontSize: '28px',
    lineHeight: '33px',
    fontWeight: '700' as const,
    letterSpacing: '-0.6px',
  },
  intro: { margin: '8px 0 22px', color: '#c4c4cc', fontFamily: FONT, fontSize: '16px', lineHeight: '24px' },
  button: { maxWidth: '342px', margin: '0 auto' },
  content: { padding: '24px 20px 28px', backgroundColor: COLOR.white },
  footer: {
    marginTop: '24px',
    paddingTop: '16px',
    borderTop: `1px solid ${COLOR.line}`,
    color: COLOR.muted,
    fontFamily: FONT,
    fontSize: '13px',
    lineHeight: '20px',
    textAlign: 'center' as const,
  },
  footerLink: { color: COLOR.muted, textDecoration: 'underline' },
}
</script>

<template>
  <EHtml lang="de">
    <EHead>
      <meta
        name="viewport"
        content="width=device-width, initial-scale=1"
      >
      <meta
        name="color-scheme"
        content="light"
      >
      <EStyle>{{ css }}</EStyle>
      <EStyle>{{ outlookCss }}</EStyle>
    </EHead>
    <EBody :style="styles.body">
      <!-- Mit dieser id lässt die Textfassung die Vorschau weg. -->
      <EPreview id="__vue-email-preview">
        {{ intro }}
      </EPreview>
      <div class="page">
        <EContainer :style="styles.container">
          <table
            role="presentation"
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
          >
            <tbody>
              <tr>
                <td
                  class="head"
                  :style="styles.head"
                >
                  <EImg
                    :src="`${siteUrl}/email/${image}.png`"
                    width="560"
                    alt=""
                    :style="styles.image"
                  />
                  <div :style="styles.headText">
                    <h1 :style="styles.title">
                      {{ title }}
                    </h1>
                    <p :style="styles.intro">
                      {{ intro }}
                    </p>
                    <div
                      v-if="buttonHref"
                      :style="styles.button"
                    >
                      <EmailButton
                        :href="buttonHref"
                        :text="buttonText"
                        :quiet="quiet"
                      />
                    </div>
                  </div>
                </td>
              </tr>
              <tr>
                <td :style="styles.content">
                  <slot />
                  <div :style="styles.footer">
                    <template v-if="footnote">
                      {{ footnote }}
                    </template>
                    <a
                      v-else
                      :href="`${siteUrl}/profil/benachrichtigungen`"
                      :style="styles.footerLink"
                    >Benachrichtigungen einstellen</a>
                    <br>Automatisch verschickt, Antworten kommen nicht an.
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </EContainer>
      </div>
    </EBody>
  </EHtml>
</template>
