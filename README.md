# FocusLog

A mobile-first, offline-first personal project timer and work log built with Next.js App Router, TypeScript, Tailwind CSS, shadcn-style components, Framer Motion, Zustand, IndexedDB, Prisma, and PostgreSQL. It includes both an open stopwatch and goal-based focus countdowns.

## What works without a database

The stopwatch, focus countdown, automatic countdown session saving, project list, work history, statistics, search, draft autosave, theme preference, PWA installation, browser refresh recovery, and JSON export work locally in IndexedDB. PostgreSQL is optional and is used only for multi-device synchronization.

## Important architecture note

This is intentionally a **single-user personal app**, not a multi-user SaaS. Cloud sync is protected by one shared `SYNC_SECRET` that you enter on each trusted device. Do not expose a deployment publicly as a shared service with this model. For multiple users, replace the shared key with proper authentication, per-user authorization, rate limiting, and row-level ownership.

## Local setup

```bash
cd "/path/to/focuslog-personal-timer"

npm install
npm run dev
```

Open `http://localhost:3000`.

The PWA service worker is enabled only in production. Test installation and offline navigation with:

```bash
cd "/path/to/focuslog-personal-timer"

npm run build
npm start
```

## Optional PostgreSQL sync

Start the included local PostgreSQL container:

```bash
cd "/path/to/focuslog-personal-timer"

cp .env.example .env
docker compose up -d
npm run db:deploy
npm run dev
```

Set a long random sync secret in `.env`:

```bash
openssl rand -base64 32
```

Then open **Settings → Optional cloud sync** and enter the same secret on each trusted device.

For an existing deployment, apply committed migrations with:

```bash
cd "/path/to/focuslog-personal-timer"

npm run db:deploy
```

## Verification

```bash
cd "/path/to/focuslog-personal-timer"

npm run typecheck
npm run lint
npm test
npm run build
```

## Data behavior

- IndexedDB is the local source of truth.
- Timer state is persisted separately so a running or paused timer survives refresh and browser restart.
- Focus countdowns accept a session goal and custom duration. Reaching zero pauses at the exact target and saves the session automatically, including after reopening the app.
- Manually stopping a countdown opens the normal completion dialog with the focus goal prefilled as the session note.
- Leaving while a timer is running triggers the browser's standard leave warning.
- Completed-session notes are autosaved while the completion dialog is open.
- Local changes are stored in an idempotent outbox and sync automatically when a configured device comes online.
- Project deletion is soft-delete based. Existing session history retains project name and color snapshots.
- Sync events are append-only. A long-running deployment should periodically prune old `SyncEvent` and `SyncMutation` rows after every active device has advanced beyond the retained cursor.

## Deployment notes

Set these environment variables on the host:

```env
DATABASE_URL=postgresql://...
SYNC_SECRET=use-a-long-random-secret
```

Run `npm run db:deploy` once for the target database. HTTPS is required for reliable PWA installation outside localhost.

## Keyboard shortcuts

- `Space`: Start, pause, or resume when focus is not inside a form or dialog.
- `Esc`: Close dialogs.

## Reliable local PWA/offline mode

`npm run dev` is intentionally for development and does not keep a service worker. An app installed from the development server can still be installed by the browser, but it will not launch after that server stops.

Use production PWA mode instead:

```bash
npm run pwa
```

Then open `http://localhost:3000/settings` and wait until the Install app card shows **Offline ready**. Only after that status appears should you install or test the app offline. You can then stop the server and reopen the installed app; projects, timer state, and sessions continue using IndexedDB.

The local server is still required for PostgreSQL synchronization and software updates. A deployed HTTPS version can sync when internet access returns without requiring your computer's local Next.js server.

