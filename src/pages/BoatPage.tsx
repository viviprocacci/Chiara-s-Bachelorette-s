import { useCallback, useEffect, useMemo, useState } from 'react'
import { Map as MapIcon, CloudSun, Waves, LocateFixed, MapPin, RefreshCw } from 'lucide-react'
import PageHeader from '@/components/layout/PageHeader'
import NavMap, { type Waypoint } from '@/components/boat/NavMap'
import NavHud from '@/components/boat/NavHud'
import WeatherPanel from '@/components/boat/WeatherPanel'
import TidePanel from '@/components/boat/TidePanel'
import { useGeolocation } from '@/hooks/useGeolocation'
import { fetchWeather, fetchMarine } from '@/lib/boat/marine-api'
import type { WeatherBundle, MarineBundle } from '@/lib/boat/marine-api'
import type { LatLng } from '@/lib/boat/geo'
import { SANTORINI_SPOTS, CALDERA_CENTER } from '@/lib/boat/santorini-spots'

type BoatTab = 'navigate' | 'weather' | 'tides'

const WAYPOINTS_KEY = 'boat_waypoints'

function loadWaypoints(): Waypoint[] {
  try {
    return JSON.parse(localStorage.getItem(WAYPOINTS_KEY) ?? '[]')
  } catch {
    return []
  }
}

export default function BoatPage() {
  const [tab, setTab] = useState<BoatTab>('navigate')
  const geo = useGeolocation()
  const [waypoints, setWaypoints] = useState<Waypoint[]>(loadWaypoints)
  const [follow, setFollow] = useState(true)
  const [showSpots, setShowSpots] = useState(false)

  const [weather, setWeather] = useState<WeatherBundle | null>(null)
  const [marine, setMarine] = useState<MarineBundle | null>(null)
  const [forecastLoading, setForecastLoading] = useState(false)
  const [forecastError, setForecastError] = useState<string | null>(null)

  // Auto-start GPS when opening the boat page
  useEffect(() => {
    geo.start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    localStorage.setItem(WAYPOINTS_KEY, JSON.stringify(waypoints))
  }, [waypoints])

  const refreshForecast = useCallback(
    async (pos: LatLng) => {
      setForecastLoading(true)
      setForecastError(null)
      const results = await Promise.allSettled([
        fetchWeather(pos.lat, pos.lng),
        fetchMarine(pos.lat, pos.lng),
      ])
      if (results[0].status === 'fulfilled') setWeather(results[0].value)
      if (results[1].status === 'fulfilled') setMarine(results[1].value)
      if (results[0].status === 'rejected' && results[1].status === 'rejected') {
        setForecastError('Could not reach the forecast service — offline data unavailable.')
      }
      setForecastLoading(false)
    },
    [],
  )

  // Re-fetch when we move ~0.05° (~3 NM) so the forecast tracks the boat
  const coarseLat = geo.fix ? Math.round(geo.fix.lat * 20) : null
  const coarseLng = geo.fix ? Math.round(geo.fix.lng * 20) : null

  // Fetch forecast for current position (or the caldera before first fix),
  // refresh every 15 minutes while the page is open.
  useEffect(() => {
    const pos =
      coarseLat !== null && coarseLng !== null
        ? { lat: coarseLat / 20, lng: coarseLng / 20 }
        : CALDERA_CENTER
    refreshForecast(pos)
    const id = setInterval(() => refreshForecast(pos), 15 * 60 * 1000)
    return () => clearInterval(id)
  }, [refreshForecast, coarseLat, coarseLng])

  const addWaypoint = useCallback((latlng: LatLng, name?: string) => {
    setWaypoints((prev) => [
      ...prev,
      {
        id: `wp-${prev.length}-${latlng.lat.toFixed(5)}-${latlng.lng.toFixed(5)}`,
        name: name ?? `Waypoint ${prev.length + 1}`,
        ...latlng,
      },
    ])
  }, [])

  const removeWaypoint = useCallback((id: string) => {
    setWaypoints((prev) => prev.filter((w) => w.id !== id))
  }, [])

  const tabs = useMemo(
    () =>
      [
        { id: 'navigate' as const, label: 'Navigate', icon: MapIcon },
        { id: 'weather' as const, label: 'Weather', icon: CloudSun },
        { id: 'tides' as const, label: 'Tides', icon: Waves },
      ] satisfies { id: BoatTab; label: string; icon: typeof MapIcon }[],
    [],
  )

  return (
    <div className="page-container">
      <PageHeader title="Boat Day" subtitle="Navigation, weather & tides" />

      <div className="mx-4 mb-2 flex gap-1 rounded-2xl border border-white/60 bg-white/40 p-1 backdrop-blur-sm">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
              tab === id ? 'bg-white text-[var(--palette-accent)] shadow-sm' : 'text-[var(--palette-text-muted)]'
            }`}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab === 'navigate' ? (
        <div className="relative mx-4 mb-2 flex-1 overflow-hidden rounded-2xl border border-white/60 shadow-sm">
          <NavMap
            fix={geo.fix}
            waypoints={waypoints}
            track={geo.track}
            follow={follow}
            onMapTap={(latlng) => addWaypoint(latlng)}
            onUserPan={() => setFollow(false)}
          />
          <NavHud
            fix={geo.fix}
            error={geo.error}
            waypoints={waypoints}
            onRemoveWaypoint={removeWaypoint}
            onClearRoute={() => setWaypoints([])}
          />

          {/* Map controls */}
          <div className="absolute bottom-4 left-3 z-[1000] flex flex-col gap-2">
            <button
              onClick={() => setFollow(true)}
              className={`flex h-11 w-11 items-center justify-center rounded-full shadow-lg backdrop-blur-md transition-colors ${
                follow ? 'bg-[#3BA4BC] text-white' : 'bg-white/85 text-[#12303a]'
              }`}
              aria-label="Center on my position"
            >
              <LocateFixed size={20} />
            </button>
            <button
              onClick={() => setShowSpots((s) => !s)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/85 text-[#12303a] shadow-lg backdrop-blur-md"
              aria-label="Santorini boat stops"
            >
              <MapPin size={20} />
            </button>
          </div>

          {/* Quick destinations sheet */}
          {showSpots && (
            <div className="absolute inset-x-3 bottom-4 z-[1100] max-h-[55%] overflow-y-auto rounded-2xl bg-white/95 p-3 shadow-xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--palette-text-muted)]">
                  Caldera stops — tap to set course
                </p>
                <button
                  onClick={() => setShowSpots(false)}
                  className="text-xs font-semibold text-[var(--palette-accent)]"
                >
                  Close
                </button>
              </div>
              <div className="space-y-1">
                {SANTORINI_SPOTS.map((spot) => (
                  <button
                    key={spot.id}
                    onClick={() => {
                      addWaypoint({ lat: spot.lat, lng: spot.lng }, spot.name)
                      setShowSpots(false)
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left active:bg-[var(--palette-bg-secondary)]"
                  >
                    <span className="text-xl">{spot.emoji}</span>
                    <span>
                      <span className="block text-sm font-medium text-[var(--palette-text)]">
                        {spot.name}
                      </span>
                      <span className="block text-[11px] text-[var(--palette-text-muted)]">
                        {spot.note}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] leading-snug text-[var(--palette-text-muted)]">
                Or tap anywhere on the map to drop a waypoint. Routes are straight-line bearings —
                always keep a lookout and mind charted hazards.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="scroll-content">
          <div className="mb-2 flex items-center justify-end">
            <button
              onClick={() => refreshForecast(geo.fix ?? CALDERA_CENTER)}
              disabled={forecastLoading}
              className="flex items-center gap-1.5 rounded-full border border-white/60 bg-white/40 px-3 py-1.5 text-xs font-semibold text-[var(--palette-text-muted)] backdrop-blur-sm active:scale-95 disabled:opacity-50"
            >
              <RefreshCw size={13} className={forecastLoading ? 'animate-spin' : ''} />
              {forecastLoading ? 'Updating…' : 'Refresh'}
            </button>
          </div>
          {tab === 'weather' ? (
            <WeatherPanel
              weather={weather}
              marine={marine}
              loading={forecastLoading}
              error={forecastError}
            />
          ) : (
            <TidePanel marine={marine} loading={forecastLoading} error={forecastError} />
          )}
        </div>
      )}
    </div>
  )
}
