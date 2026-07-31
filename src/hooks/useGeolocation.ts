import { useCallback, useEffect, useRef, useState } from 'react'
import { metersPerSecondToKnots } from '@/lib/boat/geo'

export interface GeoFix {
  lat: number
  lng: number
  accuracy: number
  /** Speed over ground in knots, null when the device can't measure it. */
  speedKn: number | null
  /** Course over ground in degrees true, null when stationary. */
  headingDeg: number | null
  timestamp: number
}

export interface GeolocationState {
  fix: GeoFix | null
  track: { lat: number; lng: number }[]
  error: string | null
  watching: boolean
  start: () => void
  stop: () => void
  clearTrack: () => void
}

const MAX_TRACK_POINTS = 500

export function useGeolocation(): GeolocationState {
  const [fix, setFix] = useState<GeoFix | null>(null)
  const [track, setTrack] = useState<{ lat: number; lng: number }[]>([])
  const [error, setError] = useState<string | null>(null)
  const [watching, setWatching] = useState(false)
  const watchId = useRef<number | null>(null)

  const stop = useCallback(() => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current)
      watchId.current = null
    }
    setWatching(false)
  }, [])

  const start = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setError('GPS is not available on this device')
      return
    }
    if (watchId.current !== null) return
    setError(null)
    setWatching(true)
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, speed, heading } = pos.coords
        setError(null)
        setFix({
          lat: latitude,
          lng: longitude,
          accuracy,
          speedKn: speed !== null && !Number.isNaN(speed) ? metersPerSecondToKnots(speed) : null,
          headingDeg: heading !== null && !Number.isNaN(heading) ? heading : null,
          timestamp: pos.timestamp,
        })
        setTrack((prev) => {
          const last = prev[prev.length - 1]
          // Only record a breadcrumb when we've moved a meaningful amount (~10 m)
          if (
            last &&
            Math.abs(last.lat - latitude) < 0.0001 &&
            Math.abs(last.lng - longitude) < 0.0001
          ) {
            return prev
          }
          const next = [...prev, { lat: latitude, lng: longitude }]
          return next.length > MAX_TRACK_POINTS ? next.slice(-MAX_TRACK_POINTS) : next
        })
      },
      (err) => {
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Location permission denied — enable it in your browser settings to navigate'
            : 'Waiting for GPS signal…',
        )
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 },
    )
  }, [])

  const clearTrack = useCallback(() => setTrack([]), [])

  useEffect(() => stop, [stop])

  return { fix, track, error, watching, start, stop, clearTrack }
}
