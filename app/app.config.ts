// Nuxt UI zeichnet den Fokus mit 25 % Deckkraft oder in Gelb, beides ist auf Weiß kaum zu sehen.
// Die Klassen stehen in `compoundVariants` ohne Bedingung, damit sie nach den Farben von Nuxt UI kommen.
const FOCUS_OUTSIDE = 'outline-primary focus-visible:outline-2 focus-visible:outline-offset-2'
const FOCUS_INSIDE = 'outline-primary focus-visible:outline-2 focus-visible:-outline-offset-2'
// Für Felder. `variant="none"` hat keinen eigenen Rahmen, dort zeigt die Umgebung den Fokus (`CommentComposer`).
const FIELD_FOCUS_VARIANTS = [{
  variant: ['outline' as const, 'soft' as const, 'subtle' as const, 'ghost' as const],
  class: { base: `${FOCUS_INSIDE} focus-visible:ring-(--accent-text)` },
}]

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'yellow',
      neutral: 'zinc',
      warning: 'orange',
    },
    button: {
      defaultVariants: {
        color: 'primary',
        variant: 'solid',
        size: 'md',
      },
      compoundVariants: [
        // Nuxt UI setzt weiße Schrift auf Gelb, sobald der helle Modus gilt.
        { color: 'primary', variant: 'solid', class: 'text-on-primary' },
        { class: FOCUS_OUTSIDE },
      ],
    },
    input: {
      compoundVariants: FIELD_FOCUS_VARIANTS,
    },
    inputMenu: {
      compoundVariants: FIELD_FOCUS_VARIANTS,
    },
    textarea: {
      compoundVariants: FIELD_FOCUS_VARIANTS,
    },
    select: {
      compoundVariants: FIELD_FOCUS_VARIANTS,
    },
    switch: {
      compoundVariants: [
        { class: { base: FOCUS_OUTSIDE } },
      ],
    },
    tabs: {
      compoundVariants: [
        { class: { trigger: FOCUS_OUTSIDE, content: FOCUS_OUTSIDE } },
        { variant: 'link', class: { trigger: FOCUS_INSIDE } },
      ],
    },
    link: {
      base: FOCUS_OUTSIDE,
    },
    navigationMenu: {
      compoundVariants: [
        { class: { link: 'before:outline-primary', childLink: 'before:outline-primary' } },
      ],
    },
    alert: {
      slots: {
        root: 'rounded-sm',
      },
    },
    badge: {
      compoundVariants: [
        { class: { base: 'rounded-sm' } },
      ],
    },
    checkbox: {
      variants: {
        color: {
          primary: { indicator: 'text-on-primary' },
        },
      },
      compoundVariants: [
        { class: { base: FOCUS_OUTSIDE } },
      ],
    },
    // Knapp gehalten: Eine Rückmeldung soll den Inhalt nicht verdrängen.
    toast: {
      slots: {
        root: 'gap-2 px-3.5 py-3 shadow-lg ring dark:bg-accented',
      },
      // Der Rahmen hebt ihn vom Inhalt ab: gelb, bei Warnung und Fehler in deren Farbe.
      variants: {
        color: {
          primary: { root: 'ring-primary' },
          success: { root: 'ring-primary' },
          info: { root: 'ring-primary' },
          neutral: { root: 'ring-primary' },
          warning: { root: 'ring-warning' },
          error: { root: 'ring-error' },
        },
      },
      compoundVariants: [
        { class: { root: FOCUS_OUTSIDE } },
      ],
    },
    // Sichere Ränder links/rechts im Querformat (viewport-fit=cover)
    container: {
      base: 'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]',
    },
    card: {
      slots: {
        root: 'rounded-md overflow-hidden',
        title: 'font-display font-semibold text-highlighted',
      },
    },
    pageCard: {
      slots: {
        root: 'relative flex rounded-md',
      },
    },
    authForm: {
      slots: {
        title: 'text-xl text-pretty font-semibold text-highlighted font-display',
        leadingIcon: 'size-20',
      },
    },
    header: {
      slots: {
        title: 'shrink-0 font-semibold text-xl text-highlighted flex items-end gap-1.5 font-display',
      },
    },
    modal: {
      slots: {
        // Nicht `--ui-header-height`: Die enthält den sicheren Rand der Kopfleiste.
        header: 'min-h-16',
        title: 'font-display font-semibold text-highlighted',
      },
      compoundVariants: [
        {
          scrollable: false,
          fullscreen: false,
          class: {
            // Mittig ausgerichtet, daher den größeren Rand auf beiden Seiten abziehen.
            content: 'max-h-[calc(100dvh-2rem-2*max(env(safe-area-inset-top),env(safe-area-inset-bottom)))] sm:max-h-[calc(100dvh-4rem-2*max(env(safe-area-inset-top),env(safe-area-inset-bottom)))]',
          },
        },
      ],
    },
    drawer: {
      slots: {
        container: 'pb-[calc(1rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))]',
      },
    },
    skeleton: {
      // Die erhöhte Fläche ist im hellen Modus weiß, Platzhalter wären darauf unsichtbar.
      base: 'bg-(--ui-border)',
    },
    slideover: {
      slots: {
        title: 'font-display font-semibold text-highlighted',
      },
    },
  },
  icon: {
    mode: 'css',
    cssLayer: 'base',
    size: '20px',
  },
})
