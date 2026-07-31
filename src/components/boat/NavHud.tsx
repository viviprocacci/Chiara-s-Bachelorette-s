import { Navigation2, Crosshair, Route, X } from 'lucide-react'
import type { GeoFix } from '@/hooks/useGeolocation'
import type { Waypoint } from './NavMap'
import {
  bearingDeg,
  compassPoint,
  distanceNM,
  etaMs,
  formatCoord,
  formatDuration,
} from '@/lib/boat/geo'

interface NavHudProps {
  fix: GeoFix | null
  error: string | null
  waypoints: Waypoint[]
  onRemoveWaypoint: (id: string) => void
  onClearRoute: () => void
}

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-[9px] font-semibold uppercase tracking-wider text-white/60">
        {label}
      </span>
      <span className="font-mono text-lg font-bold leading-tight text-white">
        {value}
        {unit && <span className="ml-0.5 text-[10px] font-medium text-white/70">{unit}</span>}
      </span>
    </div>
  )
}

export default function NavHud({
  fix,
  error,
  waypoints,
  onRemoveWaypoint,
  onClearRoute,
}: NavHudProps) {
  const speed = fix?.speedKn ?? 0
  const next = waypoints[0]

  let legInfo: { dist: number; brg: number; eta: number | null } | null = null
  let totalDist = 0
  if (fix && next) {
    legInfo = {
      dist: distanceNM(fix, next),
      brg: bearingDeg(fix, next),
      eta: etaMs(distanceNM(fix, next), speed),
    }
    let prev: { lat: number; lng: number } = fix
    for (const wp of waypoints) {
      totalDist += distanceNM(prev, wp)
      prev = wp
    }
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex flex-col gap-2 p-3">
      {/* Instruments */}
      <div className="pointer-events-auto rounded-2xl bg-[#12303a]/85 px-4 py-2.5 shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <Stat label="Speed" value={fix?.speedKn != null ? speed.toFixed(1) : '—'} unit="kn" />
          <Stat
            label="Heading"
            value={
              fix?.headingDeg != null
                ? `${Math.round(fix.headingDeg)}° ${compassPoint(fix.headingDeg)}`
                : '—'
            }
          />
          <div className="flex flex-col items-center">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-white/60">
              Position
            </span>
            <span className="font-mono text-[11px] font-semibold leading-snug text-white">
              {fix ? (
                <>
                  {formatCoord(fix.lat, 'lat')}
                  <br />
                  {formatCoord(fix.lng, 'lng')}
                </>
              ) : (
                'acquiring…'
              )}
            </span>
          </div>
        </div>
        {error && (
          <p className="mt-1.5 flex items-center gap-1 text-[11px] text-amber-300">
            <Crosshair size={12} /> {error}
          </p>
        )}
      </div>

      {/* Active leg */}
      {legInfo && next && (
        <div className="pointer-events-auto rounded-2xl bg-[#E8652B]/90 px-4 py-2 shadow-lg backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-white">
              <Navigation2
                size={18}
                style={{
                  transform: `rotate(${legInfo.brg - (fix?.headingDeg ?? 0)}deg)`,
                  transition: 'transform 0.3s',
                }}
              />
              <div>
                <p className="text-xs font-semibold leading-tight">{next.name}</p>
                <p className="font-mono text-[11px] leading-tight text-white/85">
                  {legInfo.dist.toFixed(2)} NM · {Math.round(legInfo.brg)}°{' '}
                  {compassPoint(legInfo.brg)}
                  {legInfo.eta != null && ` · ETA ${formatDuration(legInfo.eta)}`}
                </p>
              </div>
            </div>
            <button
              onClick={() => onRemoveWaypoint(next.id)}
              className="rounded-full bg-white/20 p-1.5 text-white active:scale-90"
              aria-label={`Arrived at ${next.name} — remove waypoint`}
            >
              <X size={14} />
            </button>
          </div>
          {waypoints.length > 1 && (
            <div className="mt-1 flex items-center justify-between border-t border-white/20 pt-1 text-[11px] text-white/85">
              <span className="flex items-center gap-1">
                <Route size={12} /> {waypoints.length} stops · {totalDist.toFixed(1)} NM total
              </span>
              <button onClick={onClearRoute} className="font-semibold underline">
                Clear route
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
