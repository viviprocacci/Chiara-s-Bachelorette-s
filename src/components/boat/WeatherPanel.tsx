import { Wind, Droplets, Thermometer, Gauge, Waves, Sun } from 'lucide-react'
import type { WeatherBundle, MarineBundle } from '@/lib/boat/marine-api'
import { describeWeatherCode, boatingComfort, isStale } from '@/lib/boat/marine-api'
import { compassPoint } from '@/lib/boat/geo'

interface WeatherPanelProps {
  weather: WeatherBundle | null
  marine: MarineBundle | null
  loading: boolean
  error: string | null
}

const comfortColors: Record<string, string> = {
  great: '#4C9A6B',
  good: '#3BA4BC',
  choppy: '#D99A2B',
  rough: '#C64A3B',
}

function hourLabel(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric' })
}

function dayLabel(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  if (d.toDateString() === today.toDateString()) return 'Today'
  return d.toLocaleDateString([], { weekday: 'short' })
}

export default function WeatherPanel({ weather, marine, loading, error }: WeatherPanelProps) {
  if (loading && !weather) {
    return (
      <div className="glass-card p-6 text-center text-sm text-[var(--palette-text-muted)]">
        Fetching marine forecast…
      </div>
    )
  }
  if (!weather) {
    return (
      <div className="glass-card p-6 text-center text-sm text-[var(--palette-text-muted)]">
        {error ?? 'No forecast available — check your connection.'}
      </div>
    )
  }

  const { current, hourly, daily } = weather
  const cond = describeWeatherCode(current.weatherCode)

  // Current wave height from the marine series (nearest hour)
  let waveNow: number | null = null
  let seaTemp: number | null = null
  if (marine) {
    const now = Date.now()
    let best = -1
    let bestDiff = Infinity
    marine.hourly.time.forEach((t, i) => {
      const diff = Math.abs(new Date(t).getTime() - now)
      if (diff < bestDiff) {
        bestDiff = diff
        best = i
      }
    })
    if (best >= 0) {
      waveNow = marine.hourly.waveHeight[best] ?? null
      seaTemp = marine.hourly.seaSurfaceTemperature[best] ?? null
    }
  }

  const comfort = boatingComfort(current.windSpeedKn, waveNow)
  const nowIdx = hourly.time.findIndex((t) => new Date(t).getTime() >= Date.now())
  const nextHours = nowIdx >= 0 ? hourly.time.slice(nowIdx, nowIdx + 12).map((_, k) => nowIdx + k) : []

  return (
    <div className="space-y-3">
      {/* Boating conditions banner */}
      <div
        className="rounded-2xl px-4 py-3 text-white shadow-sm"
        style={{ background: comfortColors[comfort.level] }}
      >
        <p className="text-[10px] font-semibold uppercase tracking-widest text-white/80">
          Boating conditions
        </p>
        <p className="font-display text-xl font-semibold">{comfort.label}</p>
        {isStale(weather) && (
          <p className="mt-1 text-[11px] text-white/80">
            ⚠ Offline — showing forecast from{' '}
            {new Date(weather.fetchedAt).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            })}
          </p>
        )}
      </div>

      {/* Current conditions */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-4xl">{cond.emoji}</p>
            <p className="mt-1 text-sm font-medium text-[var(--palette-text)]">{cond.label}</p>
          </div>
          <p className="font-display text-5xl font-semibold text-[var(--palette-text)]">
            {Math.round(current.temperature)}°
          </p>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2">
            <Wind size={16} className="text-[var(--palette-accent)]" />
            <span>
              <strong>{current.windSpeedKn.toFixed(0)} kn</strong>{' '}
              {compassPoint(current.windDirection)} · gusts {current.windGustsKn.toFixed(0)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Waves size={16} className="text-[var(--palette-accent)]" />
            <span>
              {waveNow != null ? (
                <>
                  <strong>{waveNow.toFixed(1)} m</strong> waves
                </>
              ) : (
                'waves n/a'
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Thermometer size={16} className="text-[var(--palette-accent)]" />
            <span>
              feels {Math.round(current.apparentTemperature)}°
              {seaTemp != null && <> · sea {Math.round(seaTemp)}°</>}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Gauge size={16} className="text-[var(--palette-accent)]" />
            <span>{Math.round(current.pressureMsl)} hPa</span>
          </div>
        </div>
      </div>

      {/* Hourly strip */}
      <div className="glass-card p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--palette-text-muted)]">
          Next 12 hours
        </p>
        <div className="-mx-1 flex gap-1 overflow-x-auto pb-1">
          {nextHours.map((i) => {
            const c = describeWeatherCode(hourly.weatherCode[i])
            return (
              <div
                key={hourly.time[i]}
                className="flex min-w-[52px] flex-col items-center gap-0.5 rounded-xl px-1 py-2"
              >
                <span className="text-[10px] text-[var(--palette-text-muted)]">
                  {hourLabel(hourly.time[i])}
                </span>
                <span className="text-lg">{c.emoji}</span>
                <span className="text-xs font-semibold">{Math.round(hourly.temperature[i])}°</span>
                <span className="flex items-center gap-0.5 text-[10px] text-[var(--palette-text-muted)]">
                  <Wind size={9} />
                  {Math.round(hourly.windSpeedKn[i])}
                </span>
                {hourly.precipitationProbability[i] > 15 && (
                  <span className="flex items-center gap-0.5 text-[10px] text-[#3BA4BC]">
                    <Droplets size={9} />
                    {hourly.precipitationProbability[i]}%
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Daily outlook */}
      <div className="glass-card p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--palette-text-muted)]">
          5-day outlook
        </p>
        <div className="space-y-1.5">
          {daily.time.map((t, i) => {
            const c = describeWeatherCode(daily.weatherCode[i])
            return (
              <div key={t} className="flex items-center justify-between text-sm">
                <span className="w-14 font-medium">{dayLabel(t)}</span>
                <span className="text-base">{c.emoji}</span>
                <span className="flex items-center gap-1 text-xs text-[var(--palette-text-muted)]">
                  <Wind size={11} />
                  {Math.round(daily.windSpeedMaxKn[i])} kn
                </span>
                <span className="text-xs text-[var(--palette-text-muted)]">
                  {daily.precipitationProbabilityMax[i]}%
                </span>
                <span className="w-16 text-right font-medium">
                  {Math.round(daily.temperatureMin[i])}° / {Math.round(daily.temperatureMax[i])}°
                </span>
              </div>
            )
          })}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[var(--palette-text-muted)]">
          <Sun size={12} />
          Sunset today:{' '}
          {daily.sunset[0]
            ? new Date(daily.sunset[0]).toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit',
              })
            : '—'}{' '}
          · Forecast by Open-Meteo
        </p>
      </div>
    </div>
  )
}
