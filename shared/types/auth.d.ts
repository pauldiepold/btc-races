import type { ClubRole } from '../utils/member/permissions'

declare module '#auth-utils' {
  interface User {
    id: number
    firstName: string
    lastName: string
    email: string
    /** Wie `Access` in `permissions.ts`. */
    roles: ClubRole[]
    isSuperuser: boolean
    sections: string[]
    avatarUrl: string | null
    hasLadvStartpass: boolean
    birthYear: number | null
    gender: 'm' | 'w' | null
  }

  interface UserSession {
    // Session wird automatisch von nuxt-auth-utils verwaltet
    _placeholder?: never
  }

  interface SecureSessionData {
    // Hier können sensitive Daten gespeichert werden
    _placeholder?: never
  }
}

export {}
