import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { AnswerTile, FullScreenMessage, TimerBar, useCountdown, useCountUp } from '../components/game'
import Confetti from '../components/Confetti'
import { vibrate } from '../lib/sound'
import { submitAnswer, useGame } from '../lib/game/api'
import { ranking } from '../lib/game/scoring'
import type { Game } from '../lib/game/types'

export default function Play() {
  const { pin = '' } = useParams()
  const { loading, game, uid, error } = useGame(pin)

  if (loading) return <FullScreenMessage title="Connecting…" />
  if (error) return <FullScreenMessage title="Couldn't connect">{error}</FullScreenMessage>
  if (!game)
    return (
      <FullScreenMessage title="The game has ended">
        <Link to="/" className="rounded-xl bg-white px-5 py-2 font-bold text-crimson">Home</Link>
      </FullScreenMessage>
    )
  if (uid && game.kicked?.[uid]) return <FullScreenMessage title="The host removed you from this game" />
  if (!uid || !game.players?.[uid]) return <Navigate to={`/join/${pin}`} replace />

  const me = game.players[uid]
  const score = game.scores?.[uid]?.score ?? 0

  return (
    <div className="flex min-h-full flex-col bg-night">
      <header className="flex items-center justify-between bg-crimson px-4 py-2 font-bold text-white">
        <span className="truncate">{me.name}</span>
        {game.current && game.status !== 'lobby' && (
          <span className="text-white/80">{game.current.index + 1} / {game.total}</span>
        )}
        <span className="rounded-lg bg-white/20 px-2">{score}</span>
      </header>
      <div className="flex flex-1 flex-col">
        <Screen pin={pin} uid={uid} game={game} />
      </div>
    </div>
  )
}

function Screen({ pin, uid, game }: { pin: string; uid: string; game: Game }) {
  switch (game.status) {
    case 'lobby':
      return (
        <Center>
          <p className="text-3xl font-extrabold">You're in!</p>
          <p className="text-lg text-snow/70">See your name on the big screen?</p>
        </Center>
      )
    case 'intro':
      return (
        <Center>
          <p className="text-lg font-bold text-sun">Question {game.current!.index + 1}</p>
          <p className="text-2xl font-extrabold">{game.current!.text}</p>
          <p className="animate-pulse text-snow/70">Get ready…</p>
        </Center>
      )
    case 'question':
      return <Answering pin={pin} uid={uid} game={game} />
    case 'reveal':
      return <Feedback uid={uid} game={game} />
    case 'leaderboard':
      return <Standing uid={uid} game={game} />
    case 'podium':
      return <Final uid={uid} game={game} />
  }
}

function Answering({ pin, uid, game }: { pin: string; uid: string; game: Game }) {
  const cur = game.current!
  const left = useCountdown(cur.startedAt, cur.timeLimit)
  const mine = game.answers?.[cur.index]?.[uid]
  const [pending, setPending] = useState<number | null>(null)
  const [err, setErr] = useState('')

  const pick = async (i: number) => {
    if (pending != null || mine) return
    setPending(i)
    try {
      await submitAnswer(pin, cur.index, i)
    } catch {
      setErr('Too late — answer not counted.')
    }
  }

  const chosen = mine?.choice ?? pending
  if (chosen != null) {
    return (
      <Center>
        <AnswerTile index={chosen} text={cur.answers[chosen]} state="picked" />
        <p className="text-2xl font-extrabold">{err || 'Answer locked in!'}</p>
        <p className="text-snow/70">Waiting for the others…</p>
      </Center>
    )
  }
  return (
    <div className="flex flex-1 flex-col gap-3 p-3">
      <TimerBar left={left} total={cur.timeLimit} />
      <p className="text-center text-lg font-bold">{cur.text}</p>
      <div className={`grid flex-1 gap-3 ${cur.answers.length > 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {cur.answers.map((a, i) =>
          a ? (
            <AnswerTile
              key={i}
              index={i}
              text={a}
              onClick={() => {
                vibrate(15)
                pick(i)
              }}
              disabled={left <= 0}
              className="animate-[kh-pop_0.3s_ease-out_both]"
              style={{ animationDelay: `${i * 60}ms` }}
            />
          ) : (
            <div key={i} />
          ),
        )}
      </div>
    </div>
  )
}

function Feedback({ uid, game }: { uid: string; game: Game }) {
  const s = game.scores?.[uid]
  const rank = useMemo(() => ranking(game).find((p) => p.id === uid)?.rank, [game, uid])
  const ok = !!s?.lastCorrect
  const gained = useCountUp(ok ? s!.lastPoints : 0, 0, 800)
  useEffect(() => {
    vibrate(ok ? 80 : [120, 80, 120])
  }, [ok])
  return (
    <div className={`flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center ${ok ? 'bg-[#13854B]' : 'bg-crimson-dark'}`}>
      <p className="animate-[kh-pop_0.4s_ease-out] text-6xl">{ok ? '✓' : s?.answered ? '✕' : '⏱'}</p>
      <p className="animate-[kh-rise_0.4s_ease-out] text-4xl font-extrabold">{ok ? 'Correct!' : s?.answered ? 'Not this time' : "Time's up"}</p>
      {ok && <p className="rounded-xl bg-white/20 px-4 py-1 text-2xl font-bold tabular-nums">+{gained}</p>}
      {ok && s!.streak >= 2 && <p className="animate-[kh-pop_0.4s_ease-out_0.5s_both] text-xl font-bold">🔥 Streak {s!.streak}</p>}
      {!ok && <p className="text-white/85">{s?.answered ? 'Shake it off — next one!' : 'Be quicker next time!'}</p>}
      {rank && <p className="text-lg text-white/85">You're in {ordinal(rank)} place</p>}
    </div>
  )
}

function Standing({ uid, game }: { uid: string; game: Game }) {
  const ranked = useMemo(() => ranking(game), [game])
  const i = ranked.findIndex((p) => p.id === uid)
  const me = ranked[i]
  const ahead = i > 0 ? ranked[i - 1] : undefined
  return (
    <Center>
      <p className="text-5xl font-extrabold">{me ? ordinal(me.rank) : '—'}</p>
      <p className="text-xl font-bold">{me?.score ?? 0} points</p>
      {ahead && <p className="text-snow/70">{ahead.score - (me?.score ?? 0)} points behind {ahead.name}</p>}
      {i === 0 && <p className="text-sun">You're on top! 🏔️</p>}
    </Center>
  )
}

function Final({ uid, game }: { uid: string; game: Game }) {
  const me = useMemo(() => ranking(game).find((p) => p.id === uid), [game, uid])
  const medal = me?.rank === 1 ? '🥇' : me?.rank === 2 ? '🥈' : me?.rank === 3 ? '🥉' : '🎉'
  const podium = !!me && me.rank <= 3
  useEffect(() => {
    if (podium) vibrate([60, 40, 60, 40, 200])
  }, [podium])
  return (
    <Center>
      {podium && <Confetti seconds={4} />}
      <p className="animate-[kh-pop_0.6s_ease-out] text-7xl">{medal}</p>
      <p className="text-4xl font-extrabold">{me ? ordinal(me.rank) : ''} place</p>
      <p className="text-xl font-bold">{me?.score ?? 0} points</p>
      <Link to="/" className="mt-4 underline">Play again</Link>
    </Center>
  )
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">{children}</div>
}

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
