/**
 * Adresse, an die der Login-Link ging. Nur im Browser und nur im Speicher: Sie steht nie in der URL,
 * nach Neuladen ist sie weg.
 */
export const useSentLinkEmail = () => useState<string | null>('sent-link-email', () => null)
