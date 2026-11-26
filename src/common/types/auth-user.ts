/** Current user: our DB profile resolved from a verified Firebase ID token. */
export interface AuthUser {
  /** our users.id (UUID) — use this for all DB relations */
  id: string;
  /** Firebase UID (token `sub`/`uid`) */
  firebaseUid: string;
  /** null for phone / anonymous sign-in or providers without email */
  email: string | null;
  emailVerified: boolean;
}

export interface AuthenticatedRequest {
  user: AuthUser;
}
