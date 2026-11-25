/** Пользователь, извлечённый из проверенного Supabase JWT. */
export interface AuthUser {
  /** auth.users.id (claim `sub`) */
  id: string;
  email: string | null;
  role: string;
}

export interface AuthenticatedRequest {
  user: AuthUser;
}
