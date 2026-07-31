/**
 * ═══════════════════════════════════════════════════════════════════
 *  TRIP CONFIG — the one file to edit when customizing this template
 * ═══════════════════════════════════════════════════════════════════
 *
 * Every name, date, label, and piece of trip-specific copy in the app
 * reads from this file. To spin up the app for a new person/trip:
 *
 *   1. Edit the values below (see CUSTOMIZE.md for a full walkthrough)
 *   2. Update the guest list + schedule in supabase/new-trip-seed.sql
 *   3. Optionally tweak colors in src/theme/palettes.ts and the icon
 *      in public/icons/icon.svg
 *
 * This file is also imported by vite.config.ts (to generate the HTML
 * title and PWA manifest), so keep it dependency-free — no imports.
 */

export interface DemoMemberConfig {
  name: string
  role: 'organizer' | 'guest'
  color: string
}

export interface DemoDayConfig {
  date: string // YYYY-MM-DD
  label: string
  paletteKey: string
}

export interface DemoEventConfig {
  day: number // index into demo.days
  title: string
  type: 'brunch' | 'boat' | 'dinner' | 'club' | 'spa' | 'pilates' | 'other'
  start: string // HH:MM (24h)
  end: string | null
  location: string | null
  notes: string | null
}

export const tripConfig = {
  // ── Identity ───────────────────────────────────────────────────
  /** Full app name — browser tab, join screen, settings, PWA install */
  appName: "Chiara's Bachelorette",
  /** Home-screen icon label (keep under ~12 characters) */
  shortName: 'Chiara Bach',
  /** PWA manifest description */
  description: 'Your bachelorette weekend itinerary & coordination hub',
  /** Location + dates line shown under the app name */
  tagline: 'West Palm Beach · July 10–12, 2026',
  /** Home page subtitle shown on non-trip days */
  homeSubtitle: 'Mamma Mia in West Palm',

  // ── People & copy ──────────────────────────────────────────────
  /** First name of the guest of honor / trip organizer */
  organizerName: 'Chiara',
  /** Badge shown next to the organizer on the join screen (e.g. "bride", "birthday girl") */
  organizerBadge: 'bride',
  /** Greeting fallback when a member has no name yet */
  fallbackNickname: 'babe',
  /** How the group is referred to in onboarding copy (e.g. "the girls", "the crew") */
  groupNickname: 'the girls',
  /** First onboarding line the organizer sees */
  organizerWelcome: "It's your bachelorette — here's your trip hub for the weekend.",

  // ── Look & feel ────────────────────────────────────────────────
  /** Browser/PWA chrome color — usually matches the default palette bg */
  themeColor: '#FDF6F4',
  /** Default palette key from src/theme/palettes.ts */
  defaultPaletteKey: 'prosecco_pink',

  // ── Storage namespace ──────────────────────────────────────────
  /**
   * Prefix for all localStorage keys. Change this per deployment so
   * two trips hosted on the same domain never share sessions.
   */
  storagePrefix: 'chiara_bach',

  // ── Demo mode (no Supabase configured) ─────────────────────────
  demo: {
    inviteCode: 'CHIARA710',
    pin: '2626',
    startDate: '2026-07-10',
    endDate: '2026-07-12',
    members: [
      { name: 'Chiara', role: 'organizer', color: '#E8A0BF' },
      { name: 'Saoirse', role: 'guest', color: '#3BA4BC' },
      { name: 'Lauren', role: 'guest', color: '#D4AF37' },
      { name: 'Vivian', role: 'guest', color: '#6B5B95' },
      { name: 'Victoria', role: 'guest', color: '#E8652B' },
      { name: 'Hannah', role: 'guest', color: '#7B9ACC' },
      { name: 'Abby', role: 'guest', color: '#C9956B' },
      { name: 'Makayla', role: 'guest', color: '#F5C6D0' },
      { name: 'Liz', role: 'guest', color: '#A8E0EE' },
    ] as DemoMemberConfig[],
    days: [
      { date: '2026-07-10', label: 'Friday', paletteKey: 'prosecco_pink' },
      { date: '2026-07-11', label: 'Saturday', paletteKey: 'mamma_mia_blue' },
      { date: '2026-07-12', label: 'Sunday', paletteKey: 'aperol_sunset' },
    ] as DemoDayConfig[],
    events: [
      { day: 0, title: 'Airbnb Check-in', type: 'other', start: '11:00', end: '12:00', location: '433 46th St, West Palm Beach, FL', notes: 'Drop bags, pool-ready' },
      { day: 0, title: 'Pool Day', type: 'other', start: '12:00', end: '18:00', location: 'Airbnb pool', notes: 'Swim / cover-ups — chill vibes' },
      { day: 0, title: "PJ's & Prosecco Night", type: 'dinner', start: '19:00', end: '22:00', location: '433 46th St, West Palm Beach, FL', notes: 'Any shade of pink pajamas — champagne & prosecco' },
      { day: 1, title: 'Super Trouper Sculpt', type: 'pilates', start: '08:00', end: '09:00', location: 'TBD — West Palm Beach', notes: 'Any shade of blue workout set' },
      { day: 1, title: 'Boat Rental', type: 'boat', start: '10:00', end: '15:00', location: 'TBD — West Palm Beach Marina', notes: 'Blue bikini + linen coverup (Santorini / Mamma Mia)' },
      { day: 1, title: 'Happy Hour & Appetizers', type: 'dinner', start: '16:00', end: '18:00', location: 'TBD — Downtown WPB', notes: 'Casual chic — blue tones' },
      { day: 1, title: 'Dinner Downtown', type: 'dinner', start: '21:00', end: '22:30', location: 'TBD — Downtown WPB', notes: 'Any shade of blue dress' },
      { day: 1, title: 'Bar Hopping', type: 'club', start: '22:30', end: '01:00', location: 'Clematis Street / Downtown WPB', notes: 'Blue dress' },
      { day: 2, title: 'Brunch', type: 'brunch', start: '11:00', end: '12:30', location: 'TBD — West Palm Beach', notes: 'Sunset satin — pinks, yellows, oranges' },
      { day: 2, title: 'Shopping & Strolling', type: 'other', start: '12:30', end: '16:00', location: 'Worth Ave / CityPlace area', notes: 'Aperol spritz & sunshine bombshell' },
    ] as DemoEventConfig[],
  },
}

export type TripConfig = typeof tripConfig
