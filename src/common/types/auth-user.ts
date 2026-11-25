/** User extracted from a verified Firebase ID token. */
export interface AuthUser {
  /** Firebase UID (claim `sub`/`uid`) — not a UUID, a ~28-char string */
  id: string;
  /** null for phone / anonymous sign-in or providers without email */
  email: string | null;
  emailVerified: boolean;
}

export interface AuthenticatedRequest {
  user: AuthUser;
}
