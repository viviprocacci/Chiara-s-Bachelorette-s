# Chiara's Bachelorette PWA

A mobile-first Progressive Web App for coordinating Chiara's bachelorette weekend in Santorini (July 10–13, 2026).

## Features

- **Day-by-day schedule** with per-day Santorini color palettes
- **RSVP check-ins** — I'm in / Running late / Skipping with confetti, sparkles, haptics & sounds
- **Chaos Mode** — amplified celebrations for boat day & club night
- **Live updates feed** with schedule-change announcements & arrival pings
- **Shared packing list** with self-assign and pack animations
- **Cost splitting** with auto-calculated balances
- **PWA** — installable, offline schedule cache, push notification hooks
- **⚜️ The Council** (`/council`) — a hidden AI board of advisors: 12 philosophers & mentors (Marcus Aurelius, Nietzsche, Maya Angelou, Alan Watts…) who counsel you in their own voices, plus a Scribe who synthesizes where they agree, clash, and what to do first

## Quick start (demo mode)

Works out of the box without Supabase:

```bash
npm install
npm run dev
```

Open the app and join with:
- **Invite code:** `CHIARA710`
- **PIN:** `2626`
- Pick your name from the guest list

## The Council (AI board of advisors)

Open `/council` (no invite code needed — it lives outside the party's join gate). Paste your
[Anthropic API key](https://platform.claude.com/) once; it's stored only in your browser's
localStorage and every request goes directly from your device to the Claude API — there is no
middleman server.

- Pick up to 6 advisors to seat at the table, ask a real question, and each answers in parallel
  in their authentic voice, grounded in their published works.
- Advisors remember their own prior counsel within a session, so follow-ups work.
- After a round, the **Scribe** can synthesize: where the council agrees, where it pulls apart,
  and one concrete first step.
- Default model is Claude Opus 5 (switchable to Sonnet 5 or Haiku 4.5 in settings).

## Production setup (Supabase)

1. Create a [Supabase](https://supabase.com) project
2. Run the migration in `supabase/migrations/001_initial_schema.sql` via the SQL editor
3. Enable anonymous auth in Supabase Dashboard → Authentication → Providers
4. Copy `.env.example` to `.env`:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_VAPID_PUBLIC_KEY=your-vapid-public-key
```

5. Deploy edge functions (optional):

```bash
supabase functions deploy validate-invite
supabase functions deploy send-push
```

## Deploy to Vercel

```bash
npm run build
```

Connect the repo to Vercel and add the environment variables above.

## Tech stack

- Vite + React + TypeScript
- Tailwind CSS + Framer Motion
- Supabase (Postgres, Realtime, Edge Functions)
- vite-plugin-pwa (Workbox)
