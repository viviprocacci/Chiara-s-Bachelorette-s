import type { LatLng } from './geo'

export interface BoatSpot extends LatLng {
  id: string
  name: string
  emoji: string
  note: string
}

// Caldera-day stops around Santorini for quick one-tap navigation.
export const SANTORINI_SPOTS: BoatSpot[] = [
  {
    id: 'vlychada',
    name: 'Vlychada Marina',
    emoji: '⚓',
    note: 'Main departure marina, south coast',
    lat: 36.3336,
    lng: 25.4344,
  },
  {
    id: 'red-beach',
    name: 'Red Beach',
    emoji: '🔴',
    note: 'Iconic red cliffs, swim stop',
    lat: 36.348,
    lng: 25.3945,
  },
  {
    id: 'white-beach',
    name: 'White Beach',
    emoji: '⚪',
    note: 'Only reachable by boat',
    lat: 36.3402,
    lng: 25.3846,
  },
  {
    id: 'hot-springs',
    name: 'Hot Springs',
    emoji: '♨️',
    note: 'Palea Kameni volcanic springs',
    lat: 36.3995,
    lng: 25.3898,
  },
  {
    id: 'thirassia',
    name: 'Thirassia (Korfos)',
    emoji: '🏝️',
    note: 'Lunch tavernas on the water',
    lat: 36.4257,
    lng: 25.3486,
  },
  {
    id: 'ammoudi',
    name: 'Ammoudi Bay',
    emoji: '🦑',
    note: 'Sunset dinner below Oia',
    lat: 36.4614,
    lng: 25.3703,
  },
  {
    id: 'oia-sunset',
    name: 'Oia Sunset Point',
    emoji: '🌅',
    note: 'Anchor for THE sunset',
    lat: 36.4655,
    lng: 25.365,
  },
]

// Default map view: the Santorini caldera.
export const CALDERA_CENTER: LatLng = { lat: 36.4, lng: 25.4 }
export const DEFAULT_ZOOM = 12
