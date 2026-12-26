/**
 * Raum-Konfiguration liegt in `shared/utils/rooms.ts`, damit Client (Tabs, Labels)
 * und Server dieselbe Quelle nutzen. Hier nur re-exportiert.
 */
export { ROOMS, getRoom, roomTitle } from '~~/shared/utils/rooms'
export type { Room } from '~~/shared/utils/rooms'
