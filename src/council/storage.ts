const KEY_API = 'council_api_key'
const KEY_MODEL = 'council_model'
const KEY_SELECTED = 'council_selected_advisors'

export function getApiKey(): string | null {
  return localStorage.getItem(KEY_API)
}

export function setApiKey(key: string): void {
  localStorage.setItem(KEY_API, key)
}

export function clearApiKey(): void {
  localStorage.removeItem(KEY_API)
}

export function getModel(fallback: string): string {
  return localStorage.getItem(KEY_MODEL) ?? fallback
}

export function setModel(model: string): void {
  localStorage.setItem(KEY_MODEL, model)
}

export function getSelectedAdvisors(fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(KEY_SELECTED)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : fallback
  } catch {
    return fallback
  }
}

export function setSelectedAdvisors(ids: string[]): void {
  localStorage.setItem(KEY_SELECTED, JSON.stringify(ids))
}
