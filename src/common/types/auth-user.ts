/** Пользователь, извлечённый из проверенного Firebase ID-токена. */
export interface AuthUser {
  /** Firebase UID (claim `sub`/`uid`) — не UUID, строка ~28 символов */
  id: string;
  /** null, если вход по телефону / анонимный / провайдер без email */
  email: string | null;
  emailVerified: boolean;
}

export interface AuthenticatedRequest {
  user: AuthUser;
}
