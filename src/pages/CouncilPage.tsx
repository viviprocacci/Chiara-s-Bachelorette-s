import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import type { Advisor } from '@/council/advisors'
import { ADVISORS, ADVISOR_MAP } from '@/council/advisors'
import {
  DEFAULT_MODEL,
  MODEL_OPTIONS,
  describeApiError,
  streamAdvisorCounsel,
  streamSynthesis,
  type CouncilRound,
} from '@/council/api'
import * as store from '@/council/storage'

const MAX_ADVISORS = 6
const DEFAULT_SELECTED = ['marcus-aurelius', 'nietzsche', 'watts']

type AnswerStatus = 'streaming' | 'done' | 'error'

interface AnswerState {
  text: string
  status: AnswerStatus
  error?: string
}

interface DisplayRound {
  id: number
  question: string
  advisorIds: string[]
  answers: Record<string, AnswerState>
  synthesis?: { text: string; status: AnswerStatus; error?: string }
}

/* ---------- tiny markdown-lite renderer (headings, bullets, bold, italics) ---------- */

function renderInline(text: string, keyPrefix: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={`${keyPrefix}-${i}`}>{part.slice(1, -1)}</em>
    }
    return <span key={`${keyPrefix}-${i}`}>{part}</span>
  })
}

function LiteMarkdown({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/)
  return (
    <>
      {blocks.map((block, bi) => {
        const lines = block.split('\n').filter((l) => l.trim() !== '')
        if (lines.length === 0) return null
        if (lines.every((l) => /^[-•]\s+/.test(l.trim()))) {
          return (
            <ul key={bi} className="my-2 list-disc space-y-1 pl-5">
              {lines.map((l, li) => (
                <li key={li}>{renderInline(l.trim().replace(/^[-•]\s+/, ''), `${bi}-${li}`)}</li>
              ))}
            </ul>
          )
        }
        return lines.map((line, li) => {
          const heading = line.match(/^#{1,4}\s+(.*)$/)
          if (heading) {
            return (
              <h4
                key={`${bi}-${li}`}
                className="mt-4 mb-1 font-display text-base font-semibold tracking-wide text-[#d4af6a]"
              >
                {renderInline(heading[1], `${bi}-${li}`)}
              </h4>
            )
          }
          return (
            <p key={`${bi}-${li}`} className="my-2 leading-relaxed">
              {renderInline(line, `${bi}-${li}`)}
            </p>
          )
        })
      })}
    </>
  )
}

/* ---------- advisor picker chip ---------- */

function AdvisorChip({
  advisor,
  selected,
  disabled,
  onToggle,
}: {
  advisor: Advisor
  selected: boolean
  disabled: boolean
  onToggle: () => void
}) {
  return (
    <button
      onClick={onToggle}
      disabled={disabled}
      title={`${advisor.name} — ${advisor.domains.join(', ')}`}
      className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-all active:scale-95 ${
        selected
          ? 'border-[#d4af6a]/70 bg-[#d4af6a]/15 text-[#f0e6d2]'
          : 'border-white/10 bg-white/5 text-white/60 hover:bg-white/10'
      } ${disabled ? 'opacity-40' : ''}`}
    >
      <span>{advisor.emoji}</span>
      <span className="font-medium">{advisor.name}</span>
    </button>
  )
}

/* ---------- answer card ---------- */

function AnswerCard({ advisor, answer }: { advisor: Advisor; answer: AnswerState }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
      style={{ borderLeft: `3px solid ${advisor.accent}` }}
    >
      <div className="mb-2 flex items-center gap-2.5">
        <div
          className="flex h-9 w-9 items-center justify-center rounded-full text-lg"
          style={{ backgroundColor: `${advisor.accent}33` }}
        >
          {advisor.emoji}
        </div>
        <div>
          <div className="font-display text-lg font-semibold leading-tight text-[#f0e6d2]">
            {advisor.name}
          </div>
          <div className="text-xs text-white/40">
            {advisor.title} · {advisor.era}
          </div>
        </div>
      </div>
      {answer.status === 'error' ? (
        <p className="text-sm italic text-red-300/80">{answer.error}</p>
      ) : (
        <div className="text-[15px] text-white/85">
          <LiteMarkdown text={answer.text} />
          {answer.status === 'streaming' && (
            <span className="ml-0.5 inline-block h-4 w-2 animate-pulseSoft bg-[#d4af6a]/70 align-text-bottom" />
          )}
        </div>
      )}
    </motion.div>
  )
}

/* ---------- main page ---------- */

export default function CouncilPage() {
  const [apiKey, setApiKeyState] = useState<string | null>(() => store.getApiKey())
  const [keyDraft, setKeyDraft] = useState('')
  const [model, setModelState] = useState(() => store.getModel(DEFAULT_MODEL))
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    store.getSelectedAdvisors(DEFAULT_SELECTED).filter((id) => ADVISOR_MAP[id]),
  )
  const [showSettings, setShowSettings] = useState(false)
  const [question, setQuestion] = useState('')
  const [rounds, setRounds] = useState<DisplayRound[]>([])
  const [busy, setBusy] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const roundCounter = useRef(0)

  useEffect(() => store.setSelectedAdvisors(selectedIds), [selectedIds])

  const selectedAdvisors = useMemo(
    () => selectedIds.map((id) => ADVISOR_MAP[id]).filter(Boolean),
    [selectedIds],
  )

  const toggleAdvisor = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= MAX_ADVISORS
          ? prev
          : [...prev, id],
    )
  }

  const saveKey = () => {
    const trimmed = keyDraft.trim()
    if (!trimmed) return
    store.setApiKey(trimmed)
    setApiKeyState(trimmed)
    setKeyDraft('')
    setShowSettings(false)
  }

  const forgetKey = () => {
    store.clearApiKey()
    setApiKeyState(null)
  }

  const changeModel = (m: string) => {
    store.setModel(m)
    setModelState(m)
  }

  const updateAnswer = (roundId: number, advisorId: string, patch: Partial<AnswerState>) => {
    setRounds((prev) =>
      prev.map((r) =>
        r.id === roundId
          ? { ...r, answers: { ...r.answers, [advisorId]: { ...r.answers[advisorId], ...patch } } }
          : r,
      ),
    )
  }

  const priorRoundsFor = (): CouncilRound[] =>
    rounds
      .filter((r) => Object.values(r.answers).some((a) => a.status === 'done'))
      .map((r) => ({
        question: r.question,
        answers: Object.fromEntries(
          Object.entries(r.answers)
            .filter(([, a]) => a.status === 'done')
            .map(([id, a]) => [id, a.text]),
        ),
      }))

  const convene = async () => {
    const q = question.trim()
    if (!q || busy || !apiKey || selectedAdvisors.length === 0) return

    const history = priorRoundsFor()
    const roundId = ++roundCounter.current
    const newRound: DisplayRound = {
      id: roundId,
      question: q,
      advisorIds: selectedAdvisors.map((a) => a.id),
      answers: Object.fromEntries(
        selectedAdvisors.map((a) => [a.id, { text: '', status: 'streaming' as AnswerStatus }]),
      ),
    }
    setRounds((prev) => [...prev, newRound])
    setQuestion('')
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller

    requestAnimationFrame(() =>
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }),
    )

    await Promise.all(
      selectedAdvisors.map(async (advisor) => {
        try {
          await streamAdvisorCounsel({
            apiKey,
            model,
            advisor,
            rounds: history,
            question: q,
            signal: controller.signal,
            onDelta: (delta) =>
              setRounds((prev) =>
                prev.map((r) =>
                  r.id === roundId
                    ? {
                        ...r,
                        answers: {
                          ...r.answers,
                          [advisor.id]: {
                            ...r.answers[advisor.id],
                            text: r.answers[advisor.id].text + delta,
                          },
                        },
                      }
                    : r,
                ),
              ),
          })
          updateAnswer(roundId, advisor.id, { status: 'done' })
        } catch (err) {
          updateAnswer(roundId, advisor.id, { status: 'error', error: describeApiError(err) })
        }
      }),
    )

    abortRef.current = null
    setBusy(false)
  }

  const synthesize = async (round: DisplayRound) => {
    if (!apiKey || busy) return
    const succeeded = round.advisorIds
      .map((id) => ({ advisor: ADVISOR_MAP[id], answer: round.answers[id] }))
      .filter(({ answer }) => answer?.status === 'done')
    if (succeeded.length < 2) return

    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    setRounds((prev) =>
      prev.map((r) => (r.id === round.id ? { ...r, synthesis: { text: '', status: 'streaming' } } : r)),
    )

    try {
      await streamSynthesis({
        apiKey,
        model,
        question: round.question,
        answers: succeeded.map(({ advisor, answer }) => ({ advisor, text: answer.text })),
        signal: controller.signal,
        onDelta: (delta) =>
          setRounds((prev) =>
            prev.map((r) =>
              r.id === round.id && r.synthesis
                ? { ...r, synthesis: { ...r.synthesis, text: r.synthesis.text + delta } }
                : r,
            ),
          ),
      })
      setRounds((prev) =>
        prev.map((r) =>
          r.id === round.id && r.synthesis
            ? { ...r, synthesis: { ...r.synthesis, status: 'done' } }
            : r,
        ),
      )
    } catch (err) {
      setRounds((prev) =>
        prev.map((r) =>
          r.id === round.id && r.synthesis
            ? { ...r, synthesis: { ...r.synthesis, status: 'error', error: describeApiError(err) } }
            : r,
        ),
      )
    }
    abortRef.current = null
    setBusy(false)
  }

  const stop = () => abortRef.current?.abort()

  const newSession = () => {
    if (busy) return
    setRounds([])
  }

  return (
    <div className="flex h-full flex-col bg-[#14161c] text-white/90" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      {/* header */}
      <header className="flex items-center justify-between px-4 py-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-[#f0e6d2]">
            ⚜️ The Council
          </h1>
          <p className="text-xs text-white/40">Your board of advisors for life</p>
        </div>
        <div className="flex items-center gap-2">
          {rounds.length > 0 && (
            <button
              onClick={newSession}
              disabled={busy}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/60 transition-all hover:bg-white/5 active:scale-95 disabled:opacity-40"
            >
              New session
            </button>
          )}
          <button
            onClick={() => setShowSettings((s) => !s)}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-white/60 transition-all hover:bg-white/5 active:scale-95"
          >
            ⚙︎ Settings
          </button>
        </div>
      </header>

      {/* settings */}
      <AnimatePresence>
        {(showSettings || !apiKey) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mx-4 mb-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              {!apiKey ? (
                <>
                  <h2 className="font-display text-lg font-semibold text-[#f0e6d2]">
                    Seat your council
                  </h2>
                  <p className="mt-1 text-sm text-white/50">
                    Paste your Anthropic API key. It's stored only in this browser and calls go
                    straight from your device to the API — no middleman server.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input
                      type="password"
                      value={keyDraft}
                      onChange={(e) => setKeyDraft(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && saveKey()}
                      placeholder="sk-ant-..."
                      className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white placeholder-white/25 outline-none focus:border-[#d4af6a]/50"
                    />
                    <button
                      onClick={saveKey}
                      disabled={!keyDraft.trim()}
                      className="rounded-xl bg-[#d4af6a] px-4 py-2.5 text-sm font-semibold text-[#14161c] transition-all active:scale-95 disabled:opacity-40"
                    >
                      Save
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm text-white/50">
                    API key saved in this browser ·{' '}
                    <button onClick={forgetKey} className="text-red-300/80 underline">
                      forget it
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-white/60">
                    Model
                    <select
                      value={model}
                      onChange={(e) => changeModel(e.target.value)}
                      className="rounded-lg border border-white/10 bg-black/30 px-2 py-1.5 text-sm text-white outline-none"
                    >
                      {MODEL_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* advisor picker */}
      <div className="px-4 pb-2">
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className="text-xs font-medium uppercase tracking-widest text-white/35">
            Advisors at the table
          </span>
          <span className="text-xs text-white/30">
            {selectedIds.length}/{MAX_ADVISORS}
          </span>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ADVISORS.map((a) => (
            <AdvisorChip
              key={a.id}
              advisor={a}
              selected={selectedIds.includes(a.id)}
              disabled={busy || (!selectedIds.includes(a.id) && selectedIds.length >= MAX_ADVISORS)}
              onToggle={() => toggleAdvisor(a.id)}
            />
          ))}
        </div>
      </div>

      {/* transcript */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
        {rounds.length === 0 && (
          <div className="mx-auto mt-10 max-w-md text-center">
            <div className="text-4xl">🏛️</div>
            <h2 className="mt-3 font-display text-xl font-semibold text-[#f0e6d2]">
              The council awaits your question
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/45">
              Twelve minds who left behind everything they ever wrote and taught. Pick who sits at
              the table, ask what's actually on your mind — a decision, a fear, a fork in the road —
              and each will counsel you in their own voice. Then let the Scribe find where they
              agree, where they clash, and what to do first.
            </p>
          </div>
        )}

        {rounds.map((round) => {
          const allSettled = round.advisorIds.every(
            (id) => round.answers[id]?.status !== 'streaming',
          )
          const doneCount = round.advisorIds.filter(
            (id) => round.answers[id]?.status === 'done',
          ).length
          return (
            <div key={round.id} className="space-y-3">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[#d4af6a]/15 px-4 py-3 text-[15px] text-[#f0e6d2]">
                {round.question}
              </div>
              {round.advisorIds.map((id) => (
                <AnswerCard key={id} advisor={ADVISOR_MAP[id]} answer={round.answers[id]} />
              ))}
              {allSettled && doneCount >= 2 && !round.synthesis && (
                <button
                  onClick={() => synthesize(round)}
                  disabled={busy}
                  className="w-full rounded-2xl border border-dashed border-[#d4af6a]/40 py-3 text-sm font-medium text-[#d4af6a] transition-all hover:bg-[#d4af6a]/10 active:scale-[0.99] disabled:opacity-40"
                >
                  📜 Ask the Scribe to synthesize the council
                </button>
              )}
              {round.synthesis && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-2xl border border-[#d4af6a]/30 bg-[#d4af6a]/[0.07] p-4"
                >
                  <div className="mb-2 flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#d4af6a]/20 text-lg">
                      📜
                    </div>
                    <div className="font-display text-lg font-semibold text-[#d4af6a]">
                      The Scribe's Synthesis
                    </div>
                  </div>
                  {round.synthesis.status === 'error' ? (
                    <p className="text-sm italic text-red-300/80">{round.synthesis.error}</p>
                  ) : (
                    <div className="text-[15px] text-white/85">
                      <LiteMarkdown text={round.synthesis.text} />
                      {round.synthesis.status === 'streaming' && (
                        <span className="ml-0.5 inline-block h-4 w-2 animate-pulseSoft bg-[#d4af6a]/70 align-text-bottom" />
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          )
        })}
      </div>

      {/* composer */}
      <div
        className="border-t border-white/10 bg-[#14161c] px-4 pt-3"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-end gap-2">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                convene()
              }
            }}
            rows={2}
            placeholder={
              apiKey
                ? rounds.length > 0
                  ? 'Ask a follow-up — they remember what they told you…'
                  : "What's actually on your mind?"
                : 'Add your API key above to begin'
            }
            disabled={!apiKey || busy}
            className="min-w-0 flex-1 resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-[15px] text-white placeholder-white/25 outline-none focus:border-[#d4af6a]/50 disabled:opacity-50"
          />
          {busy ? (
            <button
              onClick={stop}
              className="rounded-xl border border-red-300/40 px-4 py-2.5 text-sm font-semibold text-red-300 transition-all active:scale-95"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={convene}
              disabled={!apiKey || !question.trim() || selectedAdvisors.length === 0}
              className="rounded-xl bg-[#d4af6a] px-4 py-2.5 text-sm font-semibold text-[#14161c] transition-all active:scale-95 disabled:opacity-40"
            >
              Convene
            </button>
          )}
        </div>
        <p className="mt-1.5 text-center text-[10px] text-white/25">
          Advisors are deep personas channeled through Claude from each thinker's published works —
          wise company, not oracles.
        </p>
      </div>
    </div>
  )
}
