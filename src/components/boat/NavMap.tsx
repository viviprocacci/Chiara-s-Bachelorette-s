import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { LatLng } from '@/lib/boat/geo'
import type { GeoFix } from '@/hooks/useGeolocation'
import { SANTORINI_SPOTS, CALDERA_CENTER, DEFAULT_ZOOM } from '@/lib/boat/santorini-spots'

export interface Waypoint extends LatLng {
  id: string
  name: string
}

interface NavMapProps {
  fix: GeoFix | null
  waypoints: Waypoint[]
  track: LatLng[]
  follow: boolean
  onMapTap: (latlng: LatLng) => void
  onUserPan: () => void
}

function boatIcon(headingDeg: number | null) {
  const rotation = headingDeg ?? 0
  const arrow = headingDeg !== null
  return L.divIcon({
    className: '',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    html: `
      <div style="width:44px;height:44px;display:flex;align-items:center;justify-content:center;">
        <div style="transform:rotate(${rotation}deg);width:36px;height:36px;display:flex;align-items:center;justify-content:center;
          background:rgba(59,164,188,0.92);border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,0.35);">
          ${
            arrow
              ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M12 2 L19 20 L12 15.5 L5 20 Z"/></svg>`
              : `<div style="width:12px;height:12px;background:white;border-radius:50%;"></div>`
          }
        </div>
      </div>`,
  })
}

function waypointIcon(index: number) {
  return L.divIcon({
    className: '',
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    html: `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="width:26px;height:26px;background:#E8652B;border:2px solid white;border-radius:50%;
          display:flex;align-items:center;justify-content:center;color:white;font-weight:700;font-size:13px;
          font-family:'DM Sans',sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${index + 1}</div>
        <div style="width:2px;height:8px;background:#E8652B;"></div>
      </div>`,
  })
}

function spotIcon(emoji: string) {
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;
      background:rgba(255,255,255,0.9);border:1.5px solid rgba(59,164,188,0.6);border-radius:50%;
      font-size:14px;box-shadow:0 1px 4px rgba(0,0,0,0.2);">${emoji}</div>`,
  })
}

export default function NavMap({ fix, waypoints, track, follow, onMapTap, onUserPan }: NavMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const boatMarkerRef = useRef<L.Marker | null>(null)
  const accuracyRef = useRef<L.Circle | null>(null)
  const waypointLayerRef = useRef<L.LayerGroup | null>(null)
  const routeLineRef = useRef<L.Polyline | null>(null)
  const trackLineRef = useRef<L.Polyline | null>(null)
  const onMapTapRef = useRef(onMapTap)
  const onUserPanRef = useRef(onUserPan)
  onMapTapRef.current = onMapTap
  onUserPanRef.current = onUserPan

  // Create the map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [CALDERA_CENTER.lat, CALDERA_CENTER.lng],
      zoom: DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    })
    L.control.zoom({ position: 'bottomright' }).addTo(map)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenStreetMap',
    }).addTo(map)
    // Nautical marks: buoys, beacons, harbours, depth-relevant seamarks
    L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '© OpenSeaMap',
    }).addTo(map)

    SANTORINI_SPOTS.forEach((spot) => {
      L.marker([spot.lat, spot.lng], { icon: spotIcon(spot.emoji) })
        .addTo(map)
        .bindPopup(
          `<strong style="font-family:'DM Sans',sans-serif">${spot.name}</strong><br/><span style="font-size:12px">${spot.note}</span>`,
        )
    })

    waypointLayerRef.current = L.layerGroup().addTo(map)

    map.on('click', (e: L.LeafletMouseEvent) => {
      onMapTapRef.current({ lat: e.latlng.lat, lng: e.latlng.lng })
    })
    map.on('dragstart', () => onUserPanRef.current())

    mapRef.current = map
    // Leaflet needs a size kick when mounted inside animated/flex parents
    const sizeTimer = setTimeout(() => map.invalidateSize(), 50)

    return () => {
      clearTimeout(sizeTimer)
      map.remove()
      mapRef.current = null
      boatMarkerRef.current = null
      accuracyRef.current = null
      waypointLayerRef.current = null
      routeLineRef.current = null
      trackLineRef.current = null
    }
  }, [])

  // Boat position marker + accuracy circle
  useEffect(() => {
    const map = mapRef.current
    if (!map || !fix) return
    const pos: L.LatLngExpression = [fix.lat, fix.lng]

    if (!boatMarkerRef.current) {
      boatMarkerRef.current = L.marker(pos, {
        icon: boatIcon(fix.headingDeg),
        zIndexOffset: 1000,
      }).addTo(map)
      map.setView(pos, 14)
    } else {
      boatMarkerRef.current.setLatLng(pos)
      boatMarkerRef.current.setIcon(boatIcon(fix.headingDeg))
    }

    if (!accuracyRef.current) {
      accuracyRef.current = L.circle(pos, {
        radius: fix.accuracy,
        color: '#3BA4BC',
        weight: 1,
        fillOpacity: 0.08,
      }).addTo(map)
    } else {
      accuracyRef.current.setLatLng(pos)
      accuracyRef.current.setRadius(fix.accuracy)
    }

    if (follow) map.panTo(pos, { animate: true })
  }, [fix, follow])

  // Waypoint markers + route line from boat through each waypoint
  useEffect(() => {
    const map = mapRef.current
    const layer = waypointLayerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    waypoints.forEach((wp, i) => {
      L.marker([wp.lat, wp.lng], { icon: waypointIcon(i) }).addTo(layer)
    })

    const routePoints: L.LatLngExpression[] = [
      ...(fix ? [[fix.lat, fix.lng] as L.LatLngExpression] : []),
      ...waypoints.map((wp) => [wp.lat, wp.lng] as L.LatLngExpression),
    ]
    if (routeLineRef.current) {
      routeLineRef.current.remove()
      routeLineRef.current = null
    }
    if (routePoints.length >= 2) {
      routeLineRef.current = L.polyline(routePoints, {
        color: '#E8652B',
        weight: 3,
        dashArray: '8 6',
        opacity: 0.9,
      }).addTo(map)
    }
  }, [waypoints, fix])

  // Breadcrumb track
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (trackLineRef.current) {
      trackLineRef.current.remove()
      trackLineRef.current = null
    }
    if (track.length >= 2) {
      trackLineRef.current = L.polyline(
        track.map((p) => [p.lat, p.lng] as L.LatLngExpression),
        { color: '#3BA4BC', weight: 2, opacity: 0.6 },
      ).addTo(map)
    }
  }, [track])

  return <div ref={containerRef} className="h-full w-full" style={{ background: '#cfe7ee' }} />
}
