function toDate(val: Date | string | null | undefined): Date | null {
  if (!val) return null
  return val instanceof Date ? val : new Date(val as string)
}

export function formatDateTime(val: Date | string | null | undefined): string | null {
  const d = toDate(val)
  if (!d) return null
  return d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}
