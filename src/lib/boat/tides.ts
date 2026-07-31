// Tide prediction from Open-Meteo's hourly sea_level_height_msl series.
// We interpolate the hourly curve with a quadratic fit around each local
// extremum to pin high/low water times to the minute.

import type { MarineBundle } from './marine-api'

export interface TideEvent {
  time: Date
  heightM: number
  type: 'high' | 'low'
}

export interface TidePoint {
  time: Date
  heightM: number
}

/**
 * Extract high/low tide events from the hourly sea-level curve.
 * A quadratic through each extremum and its neighbours refines the
 * event time below the one-hour sampling resolution.
 */
export function extractTideEvents(marine: MarineBundle): TideEvent[] {
  const { time, seaLevelHeightMsl: h } = marine.hourly
  if (!h || h.length < 3) return []
  const events: TideEvent[] = []

  for (let i = 1; i < h.length - 1; i++) {
    const prev = h[i - 1]
    const cur = h[i]
    const next = h[i + 1]
    if (prev == null || cur == null || next == null) continue

    const isMax = cur >= prev && cur > next
    const isMin = cur <= prev && cur < next
    if (!isMax && !isMin) continue

    // Vertex of the parabola through (-1, prev), (0, cur), (1, next)
    const denom = prev - 2 * cur + next
    const offset = denom !== 0 ? Math.max(-1, Math.min(1, (prev - next) / (2 * denom))) : 0
    const height = cur - ((prev - next) * offset) / 4

    const t = new Date(time[i])
    t.setTime(t.getTime() + offset * 3600 * 1000)

    events.push({ time: t, heightM: height, type: isMax ? 'high' : 'low' })
  }
  return events
}

export function tideCurve(marine: MarineBundle, hours = 48): TidePoint[] {
  const { time, seaLevelHeightMsl: h } = marine.hourly
  if (!h) return []
  const now = Date.now()
  const points: TidePoint[] = []
  for (let i = 0; i < time.length && points.length < hours; i++) {
    const t = new Date(time[i])
    if (t.getTime() < now - 3600 * 1000 * 3) continue
    if (h[i] == null) continue
    points.push({ time: t, heightM: h[i] })
  }
  return points
}

export function nextTides(events: TideEvent[], count = 6): TideEvent[] {
  const now = Date.now()
  return events.filter((e) => e.time.getTime() >= now).slice(0, count)
}

/** Current tendency based on the surrounding curve: rising, falling, or slack. */
export function currentTendency(curve: TidePoint[]): 'rising' | 'falling' | 'slack' | null {
  const now = Date.now()
  const before = [...curve].reverse().find((p) => p.time.getTime() <= now)
  const after = curve.find((p) => p.time.getTime() > now)
  if (!before || !after) return null
  const delta = after.heightM - before.heightM
  if (Math.abs(delta) < 0.01) return 'slack'
  return delta > 0 ? 'rising' : 'falling'
}
