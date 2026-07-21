export const SESSION_COOKIE_NAME = "focuslog_session";
export const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
export const MFA_CHALLENGE_DURATION_MS = 5 * 60 * 1000;
export const MFA_PENDING_DURATION_MS = 15 * 60 * 1000;
export const APP_ISSUER = "FocusLog";

export function publicSignupEnabled(): boolean {
  return process.env.ALLOW_PUBLIC_SIGNUP !== "false";
}
