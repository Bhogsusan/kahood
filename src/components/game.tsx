import { useEffect, useState } from 'react'
import { serverNow } from '../lib/firebase'
import { setMuted, useMuted } from '../lib/sound'
import { ANSWER_KINDS, ANSWER_META, AnswerIcon } from './answers'

/** Seconds left (fractional) for a question that opened at `startedAt` (server ms). */
export function useCountdown(startedAt: number | undefined, limitSec: number) {
  const calc = () => (startedAt == null ? limitSec : Math.max(0, limitSec - (serverNow() - startedAt) / 1000))
  const [left, setLeft] = useState(calc)
  useEffect(() => {
    setLeft(calc())
    if (startedAt == null) return
    const t = setInterval(() => setLeft(calc()), 100)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startedAt, limitSec])
  return left
}

export function TimerBar({ left, total }: { left: number; total: number }) {
  return (
    <div className="h-3 w-full overflow-hidden rounded-full bg-white/15">
      <div
        className={`h-full rounded-full transition-[width] duration-100 ease-linear ${left / total < 0.25 ? 'bg-crimson' : 'bg-sun'}`}
        style={{ width: `${(left / total) * 100}%` }}
      />
    </div>
  )
}

export type TileState = 'normal' | 'correct' | 'wrong' | 'picked'

export function AnswerTile({
  index,
  text,
  state = 'normal',
  count,
  maxCount,
  onClick,
  big,
  disabled,
  className = '',
  style,
}: {
  index: number
  text?: string
  state?: TileState
  count?: number
  maxCount?: number
  onClick?: () => void
  big?: boolean
  disabled?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  const kind = ANSWER_KINDS[index]
  const dim = state === 'wrong'
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      aria-label={onClick ? `${ANSWER_META[kind].label}${text ? `: ${text}` : ''}` : undefined}
      style={style}
      className={`${className} relative flex items-center gap-3 overflow-hidden rounded-2xl text-left text-white shadow-[0_6px_0_rgba(0,0,0,0.25)] transition ${
        ANSWER_META[kind].bg
      } ${big ? 'min-h-28 p-4 sm:min-h-[min(9rem,16vh)]' : 'min-h-20 p-3'} ${dim ? 'opacity-35' : ''} ${
        state === 'correct' ? 'ring-4 ring-white' : ''
      } ${state === 'picked' ? 'ring-4 ring-sun' : ''} ${onClick ? 'active:translate-y-1 active:shadow-none' : ''}`}
    >
      <AnswerIcon kind={kind} className={`${big ? 'h-14 w-14' : 'h-10 w-10'} shrink-0`} />
      {text && <span className={`flex-1 font-bold ${big ? 'text-2xl sm:text-3xl' : 'text-xl'}`}>{text}</span>}
      {count != null && (
        <span className="ml-auto flex items-end gap-2">
          <span
            className="w-3 rounded bg-white/70"
            style={{ height: `${maxCount ? 8 + (count / maxCount) * 48 : 8}px` }}
            aria-hidden
          />
          <span className="text-2xl font-extrabold">{count}</span>
        </span>
      )}
      {state === 'correct' && <span className="absolute right-3 top-2 text-2xl font-black" aria-label="correct">✓</span>}
    </Tag>
  )
}

export function FullScreenMessage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="flex min-h-full flex-col items-center justify-center gap-4 bg-crimson p-6 text-center text-white">
      <h1 className="text-3xl font-extrabold">{title}</h1>
      {children}
    </main>
  )
}

/** Animates a number from `from` to `to`. */
export function useCountUp(to: number, from = 0, ms = 900) {
  const [v, setV] = useState(from)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return setV(to)
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      setV(Math.round(from + (to - from) * (1 - Math.pow(1 - t, 3))))
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    // Animation frames pause in hidden tabs; make sure the final number always lands.
    const done = setTimeout(() => setV(to), ms + 50)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(done)
    }
  }, [to, from, ms])
  return v
}

export function MuteButton({ className = '' }: { className?: string }) {
  const muted = useMuted()
  return (
    <button
      onClick={() => setMuted(!muted)}
      aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
      title={muted ? 'Sound off' : 'Sound on'}
      className={`grid h-9 w-9 place-items-center rounded-xl bg-white/15 text-lg text-white hover:bg-white/25 ${className}`}
    >
      {muted ? '🔇' : '🔊'}
    </button>
  )
}
