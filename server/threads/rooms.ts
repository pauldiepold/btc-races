/**
 * Raum-Konfiguration liegt in `shared/utils/rooms.ts`, damit Client (Tabs, Labels)
 * und Server (Anlage-Rechte) dieselbe Quelle nutzen. Hier nur re-exportiert.
 */
export { ROOMS, getRoom, roomTitle } from '~~/shared/utils/rooms'
export type { Room, RoomCreatorRole } from '~~/shared/utils/rooms'
