const rtf = new Intl.RelativeTimeFormat('de', { numeric: 'auto' })

/** Relative Zeitangabe auf Deutsch („vor 5 Minuten", „gestern"). */
export function relativeTime(value: Date | string): string {
  const sec = Math.round((new Date(value).getTime() - Date.now()) / 1000)
  const abs = Math.abs(sec)
  if (abs < 60) return rtf.format(sec, 'second')
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour')
  if (abs < 2592000) return rtf.format(Math.round(sec / 86400), 'day')
  if (abs < 31536000) return rtf.format(Math.round(sec / 2592000), 'month')
  return rtf.format(Math.round(sec / 31536000), 'year')
}
