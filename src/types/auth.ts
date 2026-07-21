export interface AuthUser {
  id: string;
  name: string;
  email: string;
  mfaEnabled: boolean;
}

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";
