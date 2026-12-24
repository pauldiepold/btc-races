/** „1 Gerät“, „13 Geräte“ */
export const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
