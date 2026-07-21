# FocusLog

A mobile-first, offline-first multi-user project timer and work log built with Next.js App Router, TypeScript, Tailwind CSS, Zustand, IndexedDB, Prisma, and PostgreSQL. It includes an open stopwatch, goal-based focus countdowns, account-isolated sync, password authentication, and optional authenticator MFA.

## Security model

- Passwords are salted with Node.js `scrypt`; plaintext passwords are never stored.
- Browser sessions use random opaque tokens. Only SHA-256 token hashes are stored in PostgreSQL.
- Session cookies are HttpOnly, SameSite=Lax, and Secure on HTTPS.
- Projects, work sessions, sync mutations, and sync events are scoped by `userId`.
- TOTP secrets are encrypted with AES-256-GCM using `AUTH_ENCRYPTION_KEY`.
- Authenticator codes follow RFC 6238 with a small clock-skew window and replay protection.
- Recovery codes are single-use and stored as keyed hashes.
- Login and MFA verification are throttled.
- Password changes and MFA changes revoke other active sessions.

Public signup does not verify email ownership. For a private deployment, create the required accounts, then set `ALLOW_PUBLIC_SIGNUP=false` and redeploy. Email verification and password-reset email delivery are intentionally not included in this patch.

## Offline behavior

The database/server is required for registration, login, logout, MFA changes, and cloud synchronization. After a successful login, the app stores a minimal account profile locally and creates an IndexedDB database dedicated to that user ID. That account can continue using projects, timers, history, search, and local backups while offline. When connectivity returns, the server session is checked and pending changes sync automatically.

Offline access on a shared unlocked device is similar to an installed native app: anyone with access to that browser profile can open the last signed-in account. Sign out before handing the device to someone else. Local databases remain isolated by account and are not deleted on logout, preventing accidental loss of unsynced work.

## Environment

```bash
cp .env.example .env
openssl rand -base64 32
```

Set:

```env
DATABASE_URL="postgresql://..."
AUTH_ENCRYPTION_KEY="base64-encoded-32-byte-key"
ALLOW_PUBLIC_SIGNUP="true"
```

Keep `AUTH_ENCRYPTION_KEY` stable. Changing it makes existing authenticator secrets and recovery-code hashes unusable. Users would need database-level MFA recovery.

## Clean database migration

This release intentionally clears the previous single-user cloud tables while converting them to per-user ownership. The user requested a clean start.

```bash
npm install
npm run db:generate
npm run db:deploy
```

Use the Neon direct connection URL for `db:deploy`. Use the pooled URL as the deployed `DATABASE_URL`.

## Local development

```bash
npm install
npm run db:generate
npm run db:deploy
npm run dev
```

Open `http://localhost:3000/register` and create the first account.

## PWA and offline testing

The service worker is disabled in development. Use:

```bash
npm run pwa
```

Open `/settings`, wait for **Offline ready**, sign in, open the installed app once, then test after disconnecting or stopping the local server.

## Vercel

Configure:

```env
DATABASE_URL="NEW_NEON_POOLED_URL"
AUTH_ENCRYPTION_KEY="YOUR_STABLE_BASE64_KEY"
ALLOW_PUBLIC_SIGNUP="true"
```

Run migrations from your machine with the direct Neon URL before deployment. Vercel should use `npm ci` and `npm run build`; do not run `npm start` or `npm run pwa` manually on Vercel.

## Validation

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
