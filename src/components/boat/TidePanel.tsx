import { useMemo } from 'react'
import { ArrowUp, ArrowDown, Minus } from 'lucide-react'
import type { MarineBundle } from '@/lib/boat/marine-api'
import { isStale } from '@/lib/boat/marine-api'
import { extractTideEvents, tideCurve, nextTides, currentTendency } from '@/lib/boat/tides'

interface TidePanelProps {
  marine: MarineBundle | null
  loading: boolean
  error: string | null
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function formatDay(d: Date): string {
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Today'
  const tomorrow = new Date(today.getTime() + 86400000)
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
  return d.toLocaleDateString([], { weekday: 'short' })
}

function TideChart({ marine }: { marine: MarineBundle }) {
  const points = useMemo(() => tideCurve(marine, 48), [marine])
  if (points.length < 2) return null

  const W = 320
  const H = 110
  const PAD = 14
  const heights = points.map((p) => p.heightM)
  const min = Math.min(...heights)
  const max = Math.max(...heights)
  const range = Math.max(max - min, 0.05)
  const t0 = points[0].time.getTime()
  const t1 = points[points.length - 1].time.getTime()

  const x = (t: number) => PAD + ((t - t0) / (t1 - t0)) * (W - 2 * PAD)
  const y = (h: number) => H - PAD - ((h - min) / range) * (H - 2 * PAD)

  const path = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(p.time.getTime()).toFixed(1)} ${y(p.heightM).toFixed(1)}`)
    .join(' ')
  const area = `${path} L ${x(t1).toFixed(1)} ${H - 2} L ${x(t0).toFixed(1)} ${H - 2} Z`

  const now = Date.now()
  const nowX = now >= t0 && now <= t1 ? x(now) : null

  // Interpolate current height for the "now" dot
  let nowY: number | null = null
  if (nowX !== null) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i].time.getTime()
      const b = points[i + 1].time.getTime()
      if (now >= a && now <= b) {
        const f = (now - a) / (b - a)
        nowY = y(points[i].heightM + f * (points[i + 1].heightM - points[i].heightM))
        break
      }
    }
  }

  const dayTicks: { x: number; label: string }[] = []
  for (let t = t0; t <= t1; t += 3600000) {
    const d = new Date(t)
    if (d.getHours() === 0 && d.getMinutes() === 0) {
      dayTicks.push({ x: x(t), label: d.toLocaleDateString([], { weekday: 'short' }) })
    }
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        <linearGradient id="tideFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3BA4BC" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#3BA4BC" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#tideFill)" />
      <path d={path} fill="none" stroke="#3BA4BC" strokeWidth="2" strokeLinecap="round" />
      {dayTicks.map((tick) => (
        <g key={tick.x}>
          <line x1={tick.x} y1={PAD} x2={tick.x} y2={H - PAD} stroke="#8B706C" strokeWidth="0.5" strokeDasharray="2 3" opacity="0.5" />
          <text x={tick.x + 3} y={PAD + 6} fontSize="8" fill="#8B706C">
            {tick.label}
          </text>
        </g>
      ))}
      {nowX !== null && nowY !== null && (
        <>
          <line x1={nowX} y1={PAD} x2={nowX} y2={H - PAD} stroke="#E8652B" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx={nowX} cy={nowY} r="4" fill="#E8652B" stroke="white" strokeWidth="1.5" />
        </>
      )}
    </svg>
  )
}

export default function TidePanel({ marine, loading, error }: TidePanelProps) {
  const events = useMemo(() => (marine ? extractTideEvents(marine) : []), [marine])
  const upcoming = useMemo(() => nextTides(events, 6), [events])
  const tendency = useMemo(() => (marine ? currentTendency(tideCurve(marine, 48)) : null), [marine])

  if (loading && !marine) {
    return (
      <div className="glass-card p-6 text-center text-sm text-[var(--palette-text-muted)]">
        Fetching tide predictions…
      </div>
    )
  }
  if (!marine) {
    return (
      <div className="glass-card p-6 text-center text-sm text-[var(--palette-text-muted)]">
        {error ?? 'No tide data available — check your connection.'}
      </div>
    )
  }

  const TendencyIcon = tendency === 'rising' ? ArrowUp : tendency === 'falling' ? ArrowDown : Minus

  return (
    <div className="space-y-3">
      <div className="glass-card p-4">
        <div className="mb-1 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--palette-text-muted)]">
            Sea level · next 48h
          </p>
          {tendency && (
            <span className="flex items-center gap-1 rounded-full bg-[var(--palette-accent-light)] px-2 py-0.5 text-[11px] font-semibold text-[var(--palette-text)]">
              <TendencyIcon size={12} />
              {tendency === 'slack' ? 'Slack water' : `Tide ${tendency}`}
            </span>
          )}
        </div>
        <TideChart marine={marine} />
        {isStale(marine) && (
          <p className="mt-1 text-[11px] text-amber-600">
            ⚠ Offline — predictions from{' '}
            {new Date(marine.fetchedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
          </p>
        )}
      </div>

      <div className="glass-card p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--palette-text-muted)]">
          Upcoming tides
        </p>
        {upcoming.length === 0 ? (
          <p className="text-sm text-[var(--palette-text-muted)]">No tide events in range.</p>
        ) : (
          <div className="space-y-1.5">
            {upcoming.map((e) => (
              <div key={e.time.toISOString()} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                    style={{ background: e.type === 'high' ? '#3BA4BC' : '#8B9A7B' }}
                  >
                    {e.type === 'high' ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
                  </span>
                  <span className="font-medium">{e.type === 'high' ? 'High' : 'Low'} tide</span>
                </span>
                <span className="text-[var(--palette-text-muted)]">{formatDay(e.time)}</span>
                <span className="font-mono font-semibold">{formatTime(e.time)}</span>
                <span className="w-14 text-right font-mono text-xs text-[var(--palette-text-muted)]">
                  {e.heightM >= 0 ? '+' : ''}
                  {e.heightM.toFixed(2)} m
                </span>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-[var(--palette-text-muted)]">
          Heights relative to mean sea level. The Aegean is nearly tideless (a few cm swing) — great
          news for anchoring, less dramatic for the chart. Predictions by Open-Meteo.
        </p>
      </div>
    </div>
  )
}
