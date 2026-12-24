/**
 * Bricht das Warten nach `ms` mit einem Fehler ab. Was `promise` angestoßen hat, läuft weiter:
 * Klappt es doch noch, bekommt `onLate` das Ergebnis.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string, onLate?: (value: T) => void): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let late = false
    const timer = setTimeout(() => {
      late = true
      reject(new Error(`timeout: ${label} > ${ms}ms`))
    }, ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        if (late) onLate?.(value)
        else resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}
