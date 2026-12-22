export default defineAppConfig({
  ui: {
    colors: {
      primary: 'yellow',
      neutral: 'zinc',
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
      ],
    },
    checkbox: {
      variants: {
        color: {
          primary: { indicator: 'text-on-primary' },
        },
      },
    },
    // Knapp gehalten: Eine Rückmeldung soll den Inhalt nicht verdrängen.
    toast: {
      slots: {
        root: 'gap-2 px-3 py-2.5 shadow-md',
      },
    },
    // Sichere Ränder links/rechts im Querformat (viewport-fit=cover)
    container: {
      base: 'pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))] lg:pl-[max(2rem,env(safe-area-inset-left))] lg:pr-[max(2rem,env(safe-area-inset-right))]',
    },
    card: {
      slots: {
        root: 'rounded overflow-hidden',
        title: 'font-display font-semibold text-highlighted',
      },
    },
    pageCard: {
      slots: {
        root: 'relative flex rounded',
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
