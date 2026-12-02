import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import Logo from '../components/Logo'
import { Button } from '../components/ui'
import { AnswerTile, FullScreenMessage, TimerBar, useCountdown } from '../components/game'
import {
  endGame,
  kickPlayer,
  loadHostQuiz,
  openAnswers,
  revealAnswer,
  setStatus,
  showIntro,
  useGame,
} from '../lib/game/api'
import { ranking } from '../lib/game/scoring'
import { serverNow } from '../lib/firebase'
import { INTRO_MS, type Game } from '../lib/game/types'
import type { Quiz } from '../lib/types'

export default function Host() {
  const { pin = '' } = useParams()
  const { loading, game, uid, error } = useGame(pin)
  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined)
  const navigate = useNavigate()

  useEffect(() => {
    loadHostQuiz(pin).then(setQuiz).catch(() => setQuiz(null))
  }, [pin])

  useHostEngine(pin, game, quiz ?? undefined)

  if (loading || quiz === undefined) return <FullScreenMessage title="Loading…" />
  if (error) return <FullScreenMessage title="Couldn't connect">{error}</FullScreenMessage>
  if (!game) return <FullScreenMessage title="This game has ended"><Link to="/quizzes" className="underline">Back to my quizzes</Link></FullScreenMessage>
  if (game.hostId !== uid || !quiz) return <FullScreenMessage title="Only the host can open this screen" />

  const finish = async () => {
    if (!confirm('End the game for everyone?')) return
    await endGame(pin)
    navigate('/quizzes')
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center gap-3 bg-crimson px-4 py-2">
        <Logo className="h-8 w-auto text-white" />
        <span className="font-bold text-white/90">PIN {pin}</span>
        {game.status !== 'lobby' && game.current && (
          <span className="font-bold text-white/80">· Question {game.current.index + 1} of {game.total}</span>
        )}
        <Button variant="ghost" className="ml-auto" onClick={finish}>End game</Button>
      </header>
      <div className="flex flex-1 flex-col">
        {game.status === 'lobby' && <Lobby pin={pin} game={game} quiz={quiz} />}
        {game.status === 'intro' && <Intro game={game} />}
        {game.status === 'question' && <QuestionView pin={pin} game={game} quiz={quiz} />}
        {game.status === 'reveal' && <Reveal pin={pin} game={game} />}
        {game.status === 'leaderboard' && <Leaderboard pin={pin} game={game} quiz={quiz} />}
        {game.status === 'podium' && <Podium game={game} onEnd={finish} />}
      </div>
    </div>
  )
}

/** Moves the game along on its own: intro → answering, and answering → reveal when time is up or everyone answered. */
function useHostEngine(pin: string, game: Game | null, quiz: Quiz | undefined) {
  const done = useRef(new Set<string>())
  const latest = useRef(game)
  latest.current = game

  const status = game?.status
  const index = game?.current?.index
  const startedAt = game?.current?.startedAt
  const playerCount = Object.keys(game?.players ?? {}).length
  const answerCount = index == null ? 0 : Object.keys(game?.answers?.[index] ?? {}).filter((id) => game?.players?.[id]).length

  // intro → question
  useEffect(() => {
    if (status !== 'intro' || index == null) return
    const key = `open-${index}`
    if (done.current.has(key)) return
    const t = setTimeout(() => {
      done.current.add(key)
      openAnswers(pin)
    }, INTRO_MS)
    return () => clearTimeout(t)
  }, [status, index, pin])

  // question → reveal
  useEffect(() => {
    if (status !== 'question' || index == null || startedAt == null || !quiz) return
    const key = `reveal-${index}`
    const fire = () => {
      if (done.current.has(key) || !latest.current) return
      done.current.add(key)
      revealAnswer(pin, latest.current, quiz)
    }
    if (playerCount > 0 && answerCount >= playerCount) {
      // small pause so the last tap registers visually
      const t = setTimeout(fire, 600)
      return () => clearTimeout(t)
    }
    const limit = latest.current?.current?.timeLimit ?? 20
    const ms = startedAt + limit * 1000 + 400 - serverNow()
    const t = setTimeout(fire, Math.max(0, ms))
    return () => clearTimeout(t)
  }, [status, index, startedAt, quiz, pin, playerCount, answerCount])
}

function Lobby({ pin, game, quiz }: { pin: string; game: Game; quiz: Quiz }) {
  const players = Object.entries(game.players ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt)
  const joinUrl = `${location.origin}${location.pathname}#/join/${pin}`
  const [qr, setQr] = useState('')
  useEffect(() => {
    QRCode.toDataURL(joinUrl, { margin: 1, width: 360, color: { dark: '#141B3A', light: '#FFFFFF' } }).then(setQr)
  }, [joinUrl])
  const isLocalhost = ['localhost', '127.0.0.1'].includes(location.hostname)

  return (
    <div className="flex flex-1 flex-col items-center px-4 py-8">
      <h1 className="text-center text-2xl font-bold text-snow/80">{quiz.title}</h1>
      <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row">
        <div className="rounded-3xl bg-white px-8 py-5 text-center text-night shadow-2xl">
          <p className="font-bold text-night/60">
            Join at <span className="text-crimson">{(location.host + location.pathname).replace(/\/$/, '')}</span> with Game PIN
          </p>
          <p className="text-6xl font-extrabold tracking-[0.15em] sm:text-7xl">{pin}</p>
        </div>
        {qr && <img src={qr} alt="QR code to join" className="h-40 w-40 rounded-2xl bg-white p-2 shadow-2xl" />}
      </div>
      {isLocalhost && (
        <p className="mt-3 max-w-md text-center text-sm text-sun">
          Phones can't open "localhost". Open this screen using your computer's Network address (shown when you ran npm run dev) so the QR code works.
        </p>
      )}

      <div className="mt-8 flex w-full max-w-4xl items-center justify-between">
        <span className="rounded-xl bg-white/10 px-3 py-1 text-xl font-bold">👥 {players.length}</span>
        <Button variant="sun" className="px-8 py-3 text-xl" disabled={!players.length} onClick={() => showIntro(pin, quiz, 0)}>
          Start
        </Button>
      </div>

      {!players.length && <p className="mt-10 animate-pulse text-xl font-semibold text-snow/70">Waiting for players…</p>}
      <ul className="mt-6 flex max-w-4xl flex-wrap justify-center gap-3">
        {players.map(([id, p]) => (
          <li key={id}>
            <button
              title="Click to remove"
              onClick={() => confirm(`Remove ${p.name}?`) && kickPlayer(pin, id)}
              className="rounded-xl bg-night-soft px-4 py-2 text-xl font-bold shadow ring-1 ring-white/10 hover:line-through"
            >
              {p.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Intro({ game }: { game: Game }) {
  const cur = game.current!
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-2xl font-bold text-sun">Question {cur.index + 1} of {game.total}</p>
      <h1 className="max-w-4xl text-4xl font-extrabold sm:text-6xl">{cur.text}</h1>
      <div className="h-3 w-64 overflow-hidden rounded-full bg-white/15">
        <div className="h-full origin-left animate-[kh-grow_3.5s_linear_forwards] rounded-full bg-sun" />
      </div>
    </div>
  )
}

function QuestionView({ pin, game, quiz }: { pin: string; game: Game; quiz: Quiz }) {
  const cur = game.current!
  const left = useCountdown(cur.startedAt, cur.timeLimit)
  const players = Object.keys(game.players ?? {})
  const answered = Object.keys(game.answers?.[cur.index] ?? {}).filter((id) => game.players?.[id]).length
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
      <h1 className="rounded-2xl bg-white px-6 py-4 text-center text-3xl font-extrabold text-night shadow-xl sm:text-4xl">{cur.text}</h1>
      <div className="flex flex-1 items-center justify-between gap-4">
        <div className="grid h-24 w-24 place-items-center rounded-full bg-crimson text-5xl font-extrabold shadow-xl">{Math.ceil(left)}</div>
        {cur.imageUrl ? <img src={cur.imageUrl} alt="" className="max-h-[32vh] max-w-[50vw] rounded-2xl object-contain" /> : <div />}
        <div className="text-center">
          <div className="text-5xl font-extrabold">{answered}</div>
          <div className="font-bold text-snow/70">of {players.length} answered</div>
          <Button variant="ghost" className="mt-2" onClick={() => revealAnswer(pin, game, quiz)}>Skip</Button>
        </div>
      </div>
      <TimerBar left={left} total={cur.timeLimit} />
      <div className="grid gap-3 sm:grid-cols-2">
        {cur.answers.map((a, i) => a && <AnswerTile key={i} index={i} text={a} big />)}
      </div>
    </div>
  )
}

function Reveal({ pin, game }: { pin: string; game: Game }) {
  const cur = game.current!
  const res = game.results?.[cur.index]
  const max = Math.max(1, ...(res?.counts ?? [0]))
  const last = cur.index + 1 >= game.total
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <h1 className="flex-1 rounded-2xl bg-white px-6 py-4 text-center text-3xl font-extrabold text-night shadow-xl">{cur.text}</h1>
        <Button variant="sun" className="px-8 py-3 text-xl" onClick={() => (last ? setStatus(pin, 'podium') : setStatus(pin, 'leaderboard'))}>
          {last ? 'Results 🏆' : 'Next'}
        </Button>
      </div>
      {cur.imageUrl && <img src={cur.imageUrl} alt="" className="mx-auto max-h-[28vh] rounded-2xl object-contain" />}
      <div className="mt-auto grid gap-3 sm:grid-cols-2">
        {cur.answers.map(
          (a, i) =>
            a && (
              <AnswerTile
                key={i}
                index={i}
                text={a}
                big
                count={res?.counts?.[i] ?? 0}
                maxCount={max}
                state={res?.correct?.includes(i) ? 'correct' : 'wrong'}
              />
            ),
        )}
      </div>
    </div>
  )
}

function Leaderboard({ pin, game, quiz }: { pin: string; game: Game; quiz: Quiz }) {
  const top = useMemo(() => ranking(game).slice(0, 5), [game])
  const next = game.current!.index + 1
  return (
    <div className="flex flex-1 flex-col items-center gap-6 px-4 py-8">
      <div className="flex w-full max-w-3xl items-center justify-between">
        <h1 className="text-4xl font-extrabold">Scoreboard</h1>
        <Button variant="sun" className="px-8 py-3 text-xl" onClick={() => showIntro(pin, quiz, next)}>Next</Button>
      </div>
      <ol className="flex w-full max-w-3xl flex-col gap-3">
        {top.map((p) => (
          <li key={p.id} className="flex items-center gap-4 rounded-2xl bg-white px-5 py-3 text-night shadow-lg">
            <span className="w-8 text-2xl font-extrabold text-night/50">{p.rank}</span>
            <span className="flex-1 truncate text-2xl font-bold">{p.name}</span>
            {p.streak >= 2 && <span className="rounded-lg bg-sun/20 px-2 font-bold text-[#B8740A]">🔥 {p.streak}</span>}
            <span className="text-2xl font-extrabold">{p.score}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Podium({ game, onEnd }: { game: Game; onEnd: () => void }) {
  const ranked = ranking(game)
  const [first, second, third] = ranked
  const spots = [
    { p: second, h: 'h-40', medal: '🥈', color: 'bg-[#C9CED8]' },
    { p: first, h: 'h-56', medal: '🥇', color: 'bg-sun' },
    { p: third, h: 'h-28', medal: '🥉', color: 'bg-[#D08A4E]' },
  ]
  return (
    <div className="flex flex-1 flex-col items-center justify-end gap-6 px-4 pt-8">
      <h1 className="text-4xl font-extrabold">{game.title}</h1>
      <div className="flex w-full max-w-3xl items-end justify-center gap-3">
        {spots.map(({ p, h, medal, color }, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            {p && (
              <>
                <span className="text-5xl">{medal}</span>
                <span className="max-w-full truncate text-2xl font-extrabold">{p.name}</span>
                <span className="font-bold text-snow/70">{p.score} pts</span>
              </>
            )}
            <div className={`${h} w-full rounded-t-2xl ${p ? color : 'bg-white/10'} shadow-xl`} />
          </div>
        ))}
      </div>
      <div className="mb-8 flex gap-3">
        <Link to="/quizzes"><Button variant="ghost">Back to quizzes</Button></Link>
        <Button onClick={onEnd}>End game</Button>
      </div>
    </div>
  )
}
