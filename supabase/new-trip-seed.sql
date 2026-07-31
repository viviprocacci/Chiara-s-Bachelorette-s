-- ════════════════════════════════════════════════════════════════════
--  NEW TRIP SEED — run this in the Supabase SQL Editor for a NEW trip
-- ════════════════════════════════════════════════════════════════════
--
-- Use this when deploying the template for a new person/trip:
--   1. Run all files in supabase/migrations/ first (001 → latest).
--      Note: 001 seeds Chiara's original demo trip — you can skip its
--      seed block or simply delete that trip afterwards; this script
--      creates your trip independently.
--   2. Edit every section marked ═ EDIT ═ below.
--   3. Run this script. It creates the trip, guest roster, days, and
--      events, and points restore_trip_members() at YOUR roster so the
--      organizer's "Restore names" button works for this trip.
--
-- The invite code + PIN here must match what you share with guests.
-- The app-side counterpart is src/config/trip.ts.

-- Roster table: single source of truth for the guest list, used both to
-- seed members and by restore_trip_members().
CREATE TABLE IF NOT EXISTS trip_member_roster (
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'guest',
  avatar_color TEXT NOT NULL,
  PRIMARY KEY (trip_id, display_name)
);
ALTER TABLE trip_member_roster ENABLE ROW LEVEL SECURITY; -- no policies: only reachable via SECURITY DEFINER functions

DO $$
DECLARE
  -- ═══════════════════ EDIT: TRIP BASICS ═══════════════════
  v_trip_name   TEXT := 'Chiara''s Bachelorette';
  v_invite_code TEXT := 'CHIARA710';   -- what guests type to join
  v_pin         TEXT := '2626';        -- NULL for no PIN
  v_start_date  DATE := '2026-07-10';
  v_end_date    DATE := '2026-07-12';
  v_theme       TEXT := 'prosecco_pink'; -- key from src/theme/palettes.ts

  v_trip_id UUID;
  v_day_ids UUID[] := '{}';
  v_day_id UUID;
  r RECORD;
BEGIN
  IF EXISTS (SELECT 1 FROM trips WHERE invite_code = v_invite_code) THEN
    RAISE EXCEPTION 'A trip with invite code % already exists — pick a new code or delete the old trip first', v_invite_code;
  END IF;

  INSERT INTO trips (name, start_date, end_date, invite_code, pin_hash, default_theme)
  VALUES (v_trip_name, v_start_date, v_end_date, v_invite_code, v_pin, v_theme)
  RETURNING id INTO v_trip_id;

  -- ═══════════════════ EDIT: GUEST LIST ═══════════════════
  -- Exactly one 'organizer' (the guest of honor). Colors are hex.
  INSERT INTO trip_member_roster (trip_id, display_name, role, avatar_color)
  VALUES
    (v_trip_id, 'Chiara',   'organizer', '#E8A0BF'),
    (v_trip_id, 'Saoirse',  'guest',     '#3BA4BC'),
    (v_trip_id, 'Lauren',   'guest',     '#D4AF37'),
    (v_trip_id, 'Vivian',   'guest',     '#6B5B95'),
    (v_trip_id, 'Victoria', 'guest',     '#E8652B'),
    (v_trip_id, 'Hannah',   'guest',     '#7B9ACC'),
    (v_trip_id, 'Abby',     'guest',     '#C9956B'),
    (v_trip_id, 'Makayla',  'guest',     '#F5C6D0'),
    (v_trip_id, 'Liz',      'guest',     '#A8E0EE');

  INSERT INTO trip_members (trip_id, display_name, role, avatar_color)
  SELECT trip_id, display_name, role, avatar_color
  FROM trip_member_roster WHERE trip_id = v_trip_id;

  -- ═══════════════════ EDIT: DAYS ═══════════════════
  -- palette_key options: prosecco_pink, mamma_mia_blue, aperol_sunset,
  -- club_night, default (see src/theme/palettes.ts).
  FOR r IN SELECT * FROM (VALUES
    ('2026-07-10'::date, 'Friday',   'prosecco_pink'),
    ('2026-07-11'::date, 'Saturday', 'mamma_mia_blue'),
    ('2026-07-12'::date, 'Sunday',   'aperol_sunset')
  ) AS t(d, label, palette) ORDER BY d
  LOOP
    INSERT INTO days (trip_id, date, label, palette_key, sort_order)
    VALUES (v_trip_id, r.d, r.label, r.palette, COALESCE(array_length(v_day_ids, 1), 0))
    RETURNING id INTO v_day_id;
    v_day_ids := v_day_ids || v_day_id;
  END LOOP;

  -- ═══════════════════ EDIT: EVENTS ═══════════════════
  -- day_index is 1-based (1 = first day above).
  -- event_type options: brunch, boat, dinner, club, spa, pilates, other.
  FOR r IN SELECT * FROM (VALUES
    (1, 'Airbnb Check-in',         'other',   '11:00', '12:00', '433 46th St, West Palm Beach, FL', 'Drop bags, pool-ready'),
    (1, 'Pool Day',                'other',   '12:00', '18:00', 'Airbnb pool',                      'Swim / cover-ups — chill vibes'),
    (1, 'PJ''s & Prosecco Night',  'dinner',  '19:00', '22:00', '433 46th St, West Palm Beach, FL', 'Pink pajamas — champagne & prosecco'),
    (2, 'Super Trouper Sculpt',    'pilates', '08:00', '09:00', 'TBD — West Palm Beach',            'Any shade of blue workout set'),
    (2, 'Boat Rental',             'boat',    '10:00', '15:00', 'TBD — West Palm Beach Marina',     'Blue bikini + linen coverup'),
    (2, 'Happy Hour & Appetizers', 'dinner',  '16:00', '18:00', 'TBD — Downtown WPB',               'Casual chic — blue tones'),
    (2, 'Dinner Downtown',         'dinner',  '21:00', '22:30', 'TBD — Downtown WPB',               'Any shade of blue dress'),
    (2, 'Bar Hopping',             'club',    '22:30', '01:00', 'Clematis Street / Downtown WPB',   'Blue dress'),
    (3, 'Brunch',                  'brunch',  '11:00', '12:30', 'TBD — West Palm Beach',            'Sunset satin — pinks, yellows, oranges'),
    (3, 'Shopping & Strolling',    'other',   '12:30', '16:00', 'Worth Ave / CityPlace area',       'Aperol spritz & sunshine bombshell')
  ) AS t(day_index, title, event_type, start_time, end_time, location, notes)
  LOOP
    INSERT INTO events (day_id, title, event_type, start_time, end_time, location, notes, sort_order)
    VALUES (
      v_day_ids[r.day_index], r.title, r.event_type, r.start_time::time, r.end_time::time, r.location, r.notes,
      (SELECT COUNT(*) FROM events WHERE day_id = v_day_ids[r.day_index])
    );
  END LOOP;

  RAISE NOTICE 'Trip % created — invite code %', v_trip_name, v_invite_code;
END $$;

-- Backfill rosters for any pre-existing trips (e.g. one seeded by
-- migration 001/008) so their Restore names button keeps working.
INSERT INTO trip_member_roster (trip_id, display_name, role, avatar_color)
SELECT trip_id, display_name, role, avatar_color FROM trip_members
ON CONFLICT (trip_id, display_name) DO NOTHING;

-- Point restore_trip_members() at the roster table so the organizer's
-- Settings → "Restore names" button works for any trip seeded this way.
-- (Replaces the hardcoded version from migration 008.)
CREATE OR REPLACE FUNCTION restore_trip_members(
  p_trip_id UUID,
  p_preserve_member_id UUID DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF NOT is_trip_organizer(p_trip_id) THEN
    RAISE EXCEPTION 'Only the organizer can restore members';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM trip_member_roster WHERE trip_id = p_trip_id) THEN
    RAISE EXCEPTION 'No roster found for this trip — seed trip_member_roster first';
  END IF;

  v_uid := auth.uid();
  UPDATE trip_members SET auth_uid = NULL WHERE trip_id = p_trip_id;

  INSERT INTO trip_members (trip_id, display_name, role, avatar_color)
  SELECT trip_id, display_name, role, avatar_color
  FROM trip_member_roster WHERE trip_id = p_trip_id
  ON CONFLICT (trip_id, display_name) DO UPDATE SET
    role = EXCLUDED.role,
    avatar_color = EXCLUDED.avatar_color,
    auth_uid = NULL;

  IF p_preserve_member_id IS NOT NULL THEN
    UPDATE trip_members
    SET auth_uid = v_uid
    WHERE id = p_preserve_member_id AND trip_id = p_trip_id;
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION restore_trip_members(UUID, UUID) TO anon, authenticated;
