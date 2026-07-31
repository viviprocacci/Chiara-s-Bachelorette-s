# Customizing this template for a new trip

This app is a reusable trip-hub template. Everything trip-specific lives in a
handful of clearly marked places — you never need to hunt through components.

## 1. `src/config/trip.ts` — the one file that matters

All names, dates, copy, and demo data read from this config. Edit it and the
whole app rebrands: browser tab title, PWA install name and manifest, join
screen, settings footer, onboarding tour, and demo mode.

| Setting | What it controls |
| --- | --- |
| `appName` / `shortName` / `description` | Browser tab, PWA install name, manifest |
| `tagline` | "Location · dates" line on join screen and settings |
| `homeSubtitle` | Home page subtitle outside trip dates |
| `organizerName` | Who guests are told to contact if the guest list is empty |
| `organizerBadge` | Badge next to the guest of honor on join (e.g. `bride`, `birthday girl`) |
| `fallbackNickname` / `groupNickname` | Greeting fallback + how onboarding refers to the group |
| `organizerWelcome` | First onboarding line the organizer sees |
| `themeColor` / `defaultPaletteKey` | PWA chrome color + default palette |
| `storagePrefix` | localStorage namespace — **change per deployment** so two trips on one domain don't share sessions |
| `demo.*` | Invite code, PIN, guest list, days, and events used in demo mode (no Supabase) |

The manifest and HTML `<title>` are generated from this file at build time by
a small plugin in `vite.config.ts` — no need to touch `index.html` or a
manifest file.

## 2. Theme & visuals (optional)

- **`src/theme/palettes.ts`** — per-day color palettes and avatar colors. Add
  or edit palettes, then reference their keys from the config and seed data.
- **`src/components/layout/DayDecorations.tsx`** — maps palette keys to
  animated decorations (prosecco bubbles, fish, birds). Add a case for any
  new palette, or let it fall back to none.
- **`public/icons/icon.svg`** — the app icon. It's a generic sparkle; recolor
  the gradient stops to match your palette.
- **`tailwind.config.js`** — fonts and named utility colors if you want a
  deeper restyle.
- **`src/lib/packing-defaults.ts`** — the starter packing list.

## 3. Supabase (production data)

Migrations in `supabase/migrations/` are schema + Chiara's original trip data.
For a **new trip**:

1. Create a Supabase project and run the migrations (001 → latest) in the SQL
   Editor. Enable anonymous sign-ins under Authentication → Providers.
2. Open `supabase/new-trip-seed.sql`, edit the sections marked `═ EDIT ═`
   (trip name, invite code, PIN, dates, guest list, days, events), and run it.
   It also makes the organizer's Settings → "Restore names" button work for
   your guest list instead of the original hardcoded one.
3. Keep the invite code / PIN in the seed and in `src/config/trip.ts` in sync.

## 4. Deploy checklist

- [ ] `src/config/trip.ts` edited (including a fresh `storagePrefix`)
- [ ] `supabase/new-trip-seed.sql` edited and run against your project
- [ ] `.env` set: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (+ optional `VITE_VAPID_PUBLIC_KEY`)
- [ ] `npm run build` passes locally
- [ ] Deployed (e.g. Vercel) with the same env vars
- [ ] Joined from a phone with the invite code, name badge and PWA install prompt look right
