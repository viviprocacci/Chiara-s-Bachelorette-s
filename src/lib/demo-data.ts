import type {
  Announcement,
  CheckIn,
  Day,
  Event,
  Expense,
  FeedPost,
  FeedPostComment,
  PackingItem,
  Trip,
  TripMember,
} from '@/types'
import { tripConfig } from '@/config/trip'
import { DEFAULT_PACKING_ITEMS } from '@/lib/packing-defaults'

export const DEMO_INVITE_CODE = tripConfig.demo.inviteCode

export const DEMO_PIN = tripConfig.demo.pin

export const DEMO_STATE_KEY = `${tripConfig.storagePrefix}_demo_state_v4`

export const demoTrip: Trip = {
  id: 'demo-trip-1',
  name: tripConfig.appName,
  start_date: tripConfig.demo.startDate,
  end_date: tripConfig.demo.endDate,
  invite_code: DEMO_INVITE_CODE,
  pin_hash: DEMO_PIN,
  default_theme: tripConfig.defaultPaletteKey,
  created_at: new Date().toISOString(),
}

export const demoMembers: TripMember[] = tripConfig.demo.members.map((m, i) => ({
  id: `m${i + 1}`,
  trip_id: demoTrip.id,
  auth_uid: '',
  display_name: m.name,
  role: m.role,
  avatar_color: m.color,
  venmo_username: null,
  created_at: new Date().toISOString(),
}))

export const demoDays: Day[] = tripConfig.demo.days.map((d, i) => ({
  id: `d${i + 1}`,
  trip_id: demoTrip.id,
  date: d.date,
  label: d.label,
  palette_key: d.paletteKey,
  sort_order: i,
}))

export const demoEvents: Event[] = tripConfig.demo.events.map((e, i) => ({
  id: `e${i + 1}`,
  day_id: `d${e.day + 1}`,
  title: e.title,
  event_type: e.type,
  start_time: e.start,
  end_time: e.end,
  location: e.location,
  notes: e.notes,
  sort_order: tripConfig.demo.events.slice(0, i).filter((prev) => prev.day === e.day).length,
}))

export const demoAnnouncements: Announcement[] = []

export const demoPackingItems: PackingItem[] = DEFAULT_PACKING_ITEMS.map((item, index) => ({
  id: `p${index + 1}`,
  trip_id: demoTrip.id,
  label: item.label,
  category: item.category,
  visibility: 'shared' as const,
  sort_order: index,
  created_by_member_id: null,
  assigned_member_id: null,
  is_packed: false,
  packed_by: null,
  created_at: new Date().toISOString(),
}))

export const demoExpenses: Expense[] = []

export function getDemoState() {
  const stored = localStorage.getItem(DEMO_STATE_KEY)

  if (stored) {
    try {
      const parsed = JSON.parse(stored) as {
        checkIns: CheckIn[]
        announcements: Announcement[]
        packingItems: PackingItem[]
        expenses: Expense[]
        events: Event[]
        feedPosts?: FeedPost[]
        feedPostLikes?: { post_id: string; member_id: string }[]
        feedPostComments?: FeedPostComment[]
        memberVenmo?: Record<string, string | null>
      }

      return {
        ...parsed,
        feedPosts: parsed.feedPosts ?? [],
        feedPostLikes: parsed.feedPostLikes ?? [],
        feedPostComments: parsed.feedPostComments ?? [],
        memberVenmo: parsed.memberVenmo ?? {},
        expenses: parsed.expenses ?? [],
      }
    } catch {
      // fall through
    }
  }

  return {
    checkIns: [] as CheckIn[],
    announcements: [...demoAnnouncements],
    packingItems: [...demoPackingItems],
    expenses: [] as Expense[],
    events: [...demoEvents],
    feedPosts: [] as FeedPost[],
    feedPostLikes: [] as { post_id: string; member_id: string }[],
    feedPostComments: [] as FeedPostComment[],
    memberVenmo: {} as Record<string, string | null>,
  }
}

export function saveDemoState(state: ReturnType<typeof getDemoState>) {
  localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state))
}
