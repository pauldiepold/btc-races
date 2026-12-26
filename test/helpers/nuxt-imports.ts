/** Ersatz für `#imports` in den E-Mail-Vorlagen und für dieselben Auto-Imports im Server-Code (`test/setup.ts`). */
export const useRuntimeConfig = () => ({
  public: { siteUrl: 'http://test.local' },
})
