// Weather + marine data via Open-Meteo (free, no API key, CORS-enabled).
// Responses are cached in localStorage so the last-known forecast still
// shows when the boat loses signal.

export interface CurrentWeather {
  time: string
  temperature: number
  apparentTemperature: number
  weatherCode: number
  windSpeedKn: number
  windGustsKn: number
  windDirection: number
  pressureMsl: number
}

export interface HourlyWeather {
  time: string[]
  temperature: number[]
  precipitationProbability: number[]
  weatherCode: number[]
  windSpeedKn: number[]
  windGustsKn: number[]
  windDirection: number[]
  uvIndex: number[]
  visibility: number[]
}

export interface DailyWeather {
  time: string[]
  weatherCode: number[]
  temperatureMax: number[]
  temperatureMin: number[]
  windSpeedMaxKn: number[]
  precipitationProbabilityMax: number[]
  sunrise: string[]
  sunset: string[]
}

export interface WeatherBundle {
  fetchedAt: number
  latitude: number
  longitude: number
  current: CurrentWeather
  hourly: HourlyWeather
  daily: DailyWeather
}

export interface MarineBundle {
  fetchedAt: number
  latitude: number
  longitude: number
  hourly: {
    time: string[]
    waveHeight: number[]
    waveDirection: number[]
    wavePeriod: number[]
    seaSurfaceTemperature: number[]
    seaLevelHeightMsl: number[]
  }
}

const WEATHER_CACHE_KEY = 'boat_weather_cache'
const MARINE_CACHE_KEY = 'boat_marine_cache'
export const STALE_AFTER_MS = 30 * 60 * 1000

function readCache<T extends { fetchedAt: number }>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // storage full or unavailable — live data still works
  }
}

export function isStale(bundle: { fetchedAt: number }): boolean {
  return Date.now() - bundle.fetchedAt > STALE_AFTER_MS
}

export async function fetchWeather(lat: number, lng: number): Promise<WeatherBundle> {
  const cached = readCache<WeatherBundle>(WEATHER_CACHE_KEY)
  try {
    const params = new URLSearchParams({
      latitude: lat.toFixed(4),
      longitude: lng.toFixed(4),
      current:
        'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl',
      hourly:
        'temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,uv_index,visibility',
      daily:
        'weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_probability_max,sunrise,sunset',
      wind_speed_unit: 'kn',
      timezone: 'auto',
      forecast_days: '5',
    })
    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`)
    if (!res.ok) throw new Error(`Weather API ${res.status}`)
    const data = await res.json()
    const bundle: WeatherBundle = {
      fetchedAt: Date.now(),
      latitude: data.latitude,
      longitude: data.longitude,
      current: {
        time: data.current.time,
        temperature: data.current.temperature_2m,
        apparentTemperature: data.current.apparent_temperature,
        weatherCode: data.current.weather_code,
        windSpeedKn: data.current.wind_speed_10m,
        windGustsKn: data.current.wind_gusts_10m,
        windDirection: data.current.wind_direction_10m,
        pressureMsl: data.current.pressure_msl,
      },
      hourly: {
        time: data.hourly.time,
        temperature: data.hourly.temperature_2m,
        precipitationProbability: data.hourly.precipitation_probability,
        weatherCode: data.hourly.weather_code,
        windSpeedKn: data.hourly.wind_speed_10m,
        windGustsKn: data.hourly.wind_gusts_10m,
        windDirection: data.hourly.wind_direction_10m,
        uvIndex: data.hourly.uv_index,
        visibility: data.hourly.visibility,
      },
      daily: {
        time: data.daily.time,
        weatherCode: data.daily.weather_code,
        temperatureMax: data.daily.temperature_2m_max,
        temperatureMin: data.daily.temperature_2m_min,
        windSpeedMaxKn: data.daily.wind_speed_10m_max,
        precipitationProbabilityMax: data.daily.precipitation_probability_max,
        sunrise: data.daily.sunrise,
        sunset: data.daily.sunset,
      },
    }
    writeCache(WEATHER_CACHE_KEY, bundle)
    return bundle
  } catch (err) {
    if (cached) return cached
    throw err
  }
}

export async function fetchMarine(lat: number, lng: number): Promise<MarineBundle> {
  const cached = readCache<MarineBundle>(MARINE_CACHE_KEY)
  try {
    const params = new URLSearchParams({
      latitude: lat.toFixed(4),
      longitude: lng.toFixed(4),
      hourly:
        'wave_height,wave_direction,wave_period,sea_surface_temperature,sea_level_height_msl',
      timezone: 'auto',
      forecast_days: '5',
    })
    const res = await fetch(`https://marine-api.open-meteo.com/v1/marine?${params}`)
    if (!res.ok) throw new Error(`Marine API ${res.status}`)
    const data = await res.json()
    const bundle: MarineBundle = {
      fetchedAt: Date.now(),
      latitude: data.latitude,
      longitude: data.longitude,
      hourly: {
        time: data.hourly.time,
        waveHeight: data.hourly.wave_height,
        waveDirection: data.hourly.wave_direction,
        wavePeriod: data.hourly.wave_period,
        seaSurfaceTemperature: data.hourly.sea_surface_temperature,
        seaLevelHeightMsl: data.hourly.sea_level_height_msl,
      },
    }
    writeCache(MARINE_CACHE_KEY, bundle)
    return bundle
  } catch (err) {
    if (cached) return cached
    throw err
  }
}

// WMO weather interpretation codes → label + emoji
const WEATHER_CODES: Record<number, { label: string; emoji: string }> = {
  0: { label: 'Clear sky', emoji: '☀️' },
  1: { label: 'Mainly clear', emoji: '🌤️' },
  2: { label: 'Partly cloudy', emoji: '⛅' },
  3: { label: 'Overcast', emoji: '☁️' },
  45: { label: 'Fog', emoji: '🌫️' },
  48: { label: 'Rime fog', emoji: '🌫️' },
  51: { label: 'Light drizzle', emoji: '🌦️' },
  53: { label: 'Drizzle', emoji: '🌦️' },
  55: { label: 'Heavy drizzle', emoji: '🌧️' },
  61: { label: 'Light rain', emoji: '🌦️' },
  63: { label: 'Rain', emoji: '🌧️' },
  65: { label: 'Heavy rain', emoji: '🌧️' },
  66: { label: 'Freezing rain', emoji: '🌧️' },
  67: { label: 'Freezing rain', emoji: '🌧️' },
  71: { label: 'Light snow', emoji: '🌨️' },
  73: { label: 'Snow', emoji: '🌨️' },
  75: { label: 'Heavy snow', emoji: '❄️' },
  77: { label: 'Snow grains', emoji: '🌨️' },
  80: { label: 'Light showers', emoji: '🌦️' },
  81: { label: 'Showers', emoji: '🌧️' },
  82: { label: 'Heavy showers', emoji: '⛈️' },
  85: { label: 'Snow showers', emoji: '🌨️' },
  86: { label: 'Snow showers', emoji: '🌨️' },
  95: { label: 'Thunderstorm', emoji: '⛈️' },
  96: { label: 'Storm w/ hail', emoji: '⛈️' },
  99: { label: 'Storm w/ hail', emoji: '⛈️' },
}

export function describeWeatherCode(code: number): { label: string; emoji: string } {
  return WEATHER_CODES[code] ?? { label: 'Unknown', emoji: '🌊' }
}

/** Beaufort-style small-craft comfort assessment for a bachelorette boat day. */
export function boatingComfort(windKn: number, waveM: number | null): {
  level: 'great' | 'good' | 'choppy' | 'rough'
  label: string
} {
  if (windKn >= 22 || (waveM !== null && waveM >= 1.5)) {
    return { level: 'rough', label: 'Rough — consider staying in port' }
  }
  if (windKn >= 16 || (waveM !== null && waveM >= 1.0)) {
    return { level: 'choppy', label: 'Choppy — hold onto your prosecco' }
  }
  if (windKn >= 11 || (waveM !== null && waveM >= 0.5)) {
    return { level: 'good', label: 'Good — light chop' }
  }
  return { level: 'great', label: 'Great — calm seas ahead' }
}
