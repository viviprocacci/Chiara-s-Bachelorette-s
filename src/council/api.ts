import Anthropic from '@anthropic-ai/sdk'
import type { Advisor } from './advisors'
import { buildSystemPrompt } from './advisors'

export interface CouncilRound {
  question: string
  answers: Record<string, string>
}

export const MODEL_OPTIONS = [
  { id: 'claude-opus-5', label: 'Opus 5 — deepest counsel' },
  { id: 'claude-sonnet-5', label: 'Sonnet 5 — balanced' },
  { id: 'claude-haiku-4-5', label: 'Haiku 4.5 — quick takes' },
] as const

export const DEFAULT_MODEL = 'claude-opus-5'

function getClient(apiKey: string): Anthropic {
  return new Anthropic({
    apiKey,
    // The council runs entirely in the user's own browser with their own key —
    // nothing is proxied through a server, so browser access is intentional.
    dangerouslyAllowBrowser: true,
  })
}

function buildAdvisorMessages(
  advisor: Advisor,
  rounds: CouncilRound[],
  question: string,
): Anthropic.MessageParam[] {
  const messages: Anthropic.MessageParam[] = []
  for (const round of rounds) {
    const answer = round.answers[advisor.id]
    if (!answer) continue
    messages.push({ role: 'user', content: round.question })
    messages.push({ role: 'assistant', content: answer })
  }
  messages.push({ role: 'user', content: question })
  return messages
}

export interface StreamOptions {
  apiKey: string
  model: string
  signal?: AbortSignal
  onDelta: (text: string) => void
}

/**
 * Streams one advisor's counsel. Resolves with the full response text.
 * Prior rounds this advisor answered are replayed as conversation history,
 * so each advisor genuinely remembers their own past counsel.
 */
export async function streamAdvisorCounsel(
  opts: StreamOptions & { advisor: Advisor; rounds: CouncilRound[]; question: string },
): Promise<string> {
  const client = getClient(opts.apiKey)
  const stream = client.messages.stream(
    {
      model: opts.model,
      max_tokens: 8192,
      system: buildSystemPrompt(opts.advisor),
      messages: buildAdvisorMessages(opts.advisor, opts.rounds, opts.question),
    },
    { signal: opts.signal },
  )

  stream.on('text', (delta) => opts.onDelta(delta))

  const final = await stream.finalMessage()
  if (final.stop_reason === 'refusal') {
    throw new Error(`${opts.advisor.name} declined to counsel on this matter.`)
  }
  return final.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
}

const SCRIBE_SYSTEM = `You are the Scribe of a private council of advisors — historical philosophers and mentors who have each just given counsel to one person about their real life. Your task is to synthesize the session.

Write a short synthesis (200–300 words) with exactly these parts, using these markdown headings:
### Where the council agrees
The shared ground beneath their different vocabularies.
### Where they pull apart
The genuine tension(s) — name which advisors stand where, and what choosing between them would mean. If there is no real tension, say so honestly.
### The first step
One concrete action for the next 48 hours that honors the strongest counsel given.

Be plainspoken and useful. Do not flatter the advisors or the questioner. Do not invent counsel no one gave.`

export async function streamSynthesis(
  opts: StreamOptions & { question: string; answers: { advisor: Advisor; text: string }[] },
): Promise<string> {
  const client = getClient(opts.apiKey)
  const transcript = opts.answers
    .map(({ advisor, text }) => `--- ${advisor.name} (${advisor.title}) ---\n${text}`)
    .join('\n\n')

  const stream = client.messages.stream(
    {
      model: opts.model,
      max_tokens: 4096,
      system: SCRIBE_SYSTEM,
      messages: [
        {
          role: 'user',
          content: `The question put to the council:\n"${opts.question}"\n\nThe counsel given:\n\n${transcript}`,
        },
      ],
    },
    { signal: opts.signal },
  )

  stream.on('text', (delta) => opts.onDelta(delta))

  const final = await stream.finalMessage()
  return final.content
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
}

export function describeApiError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return 'Invalid API key — check it in settings.'
  }
  if (err instanceof Anthropic.RateLimitError) {
    return 'Rate limited — give it a moment and try again.'
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return 'Could not reach the API — check your connection.'
  }
  if (err instanceof Anthropic.APIError) {
    return `API error (${err.status}): ${err.message}`
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError') return 'Stopped.'
    return err.message
  }
  return 'Something went wrong.'
}
