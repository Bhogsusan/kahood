import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import QRCode from 'qrcode'
import Logo from '../components/Logo'
import { Button } from '../components/ui'
import { AnswerTile, FullScreenMessage, MuteButton, TimerBar, useCountdown, useCountUp } from '../components/game'
import Confetti from '../components/Confetti'
import ClipPlayer from '../components/ClipPlayer'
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
import { previousRanks, ranking } from '../lib/game/scoring'
import { resultsCsv } from '../lib/game/results'
import { downloadFile } from '../lib/quizStore'
import { playMusic, sfx, unlockAudio } from '../lib/sound'
import { serverNow } from '../lib/firebase'
import { INTRO_MS, type Game } from '../lib/game/types'
import type { Quiz } from '../lib/types'

export default function Host() {
  const { pin = '' } = useParams()
  const { loading, game, uid, error } = useGame(pin)
  const [quiz, setQuiz] = useState<Quiz | null | undefined>(undefined)
  const [clipSlot, setClipSlot] = useState<HTMLElement | null>(null)
  const [clipOn, setClipOn] = useState(-1) // the last question whose clip got going (or was skipped)
  const [ad, setAd] = useState(false) // YouTube is showing an ad
  const [adOn, setAdOn] = useState(-1) // the last question that had to wait for an ad
  const [warm, setWarm] = useState(false) // YouTube's player has been running once
  const navigate = useNavigate()

  useEffect(() => {
    loadHostQuiz(pin).then(setQuiz).catch(() => setQuiz(null))
  }, [pin])

  const status = game?.status
  const index = game?.current?.index ?? 0
  const hasClip = !!quiz?.questions[index]?.video
  const clipWait = !hasClip || clipOn === index ? 0 : adOn === index ? AD_WAIT_MS : CLIP_WAIT_MS
  useHostEngine(pin, game, quiz ?? undefined, clipWait)
  useEffect(() => {
    if (ad && status === 'intro') setAdOn(index)
  }, [ad, status, index])

  // Background music: upbeat while people join, tense while answering, quiet otherwise.
  // Video clips have their own sound, so the music stays off for those questions.
  useEffect(() => {
    playMusic(status === 'lobby' ? 'lobby' : status === 'question' && !hasClip ? 'question' : null)
  }, [status, hasClip])
  useEffect(() => () => playMusic(null), [])

  if (loading || quiz === undefined) return <FullScreenMessage title="Loading…" />
  if (error) return <FullScreenMessage title="Couldn't connect">{error}</FullScreenMessage>
  if (!game) return <FullScreenMessage title="This game has ended"><Link to="/quizzes" className="underline">Back to my quizzes</Link></FullScreenMessage>
  if (game.hostId !== uid || !quiz) return <FullScreenMessage title="Only the host can open this screen" />

  // The clip to play now, or the next one to load. Loading starts as soon as the question before
  // it is over, so the clip is ready by the time everyone has looked at the scoreboard.
  const asking = status === 'intro' || status === 'question'
  const clip = quiz.questions.slice(asking || status === 'lobby' ? index : index + 1).find((q) => q.video)?.video
  // YouTube's player needs a few seconds the first time it runs, and may show an ad. That happens in
  // the lobby, muted and on the opening of the video. It must be on screen: YouTube doesn't allow
  // starting a hidden player.
  const warmUp = !!clip && status === 'lobby' && !warm
  // Loading a clip ahead can bring an ad as well. It then runs in a small box on the screen between.
  const adSlot = ad ? setClipSlot : undefined

  const finish = async () => {
    if (!confirm('End the game for everyone?')) return
    await endGame(pin)
    navigate('/quizzes')
  }

  return (
    <div className="flex min-h-full flex-col" onPointerDown={unlockAudio}>
      <header className="flex items-center gap-3 bg-crimson px-4 py-2">
        <Logo className="h-8 w-auto text-white" />
        <span className="font-bold text-white/90">PIN {pin}</span>
        {game.status !== 'lobby' && game.current && (
          <span className="font-bold text-white/80">· Question {game.current.index + 1} of {game.total}</span>
        )}
        <MuteButton className="ml-auto" />
        <Button variant="ghost" onClick={finish}>End game</Button>
      </header>
      <div className="flex flex-1 flex-col">
        {game.status === 'lobby' && <Lobby pin={pin} game={game} quiz={quiz} clipSlot={warmUp ? setClipSlot : adSlot} />}
        {game.status === 'intro' && (
          <Intro game={game} quiz={quiz} clipSlot={setClipSlot} waiting={clipWait > 0} onSkipClip={() => setClipOn(index)} />
        )}
        {game.status === 'question' && <QuestionView pin={pin} game={game} quiz={quiz} clipSlot={setClipSlot} />}
        {game.status === 'reveal' && <Reveal pin={pin} game={game} adSlot={adSlot} />}
        {game.status === 'leaderboard' && <Leaderboard pin={pin} game={game} quiz={quiz} adSlot={adSlot} />}
        {game.status === 'podium' && <Podium game={game} quiz={quiz} onEnd={finish} />}
      </div>
      {clip && (
        <ClipPlayer
          clip={warmUp ? { id: clip.id, start: 0, end: 3 } : clip}
          slot={asking || warmUp || ad ? clipSlot : null}
          due={asking || warmUp}
          silent={status === 'lobby'}
          ad={ad}
          onAd={setAd}
          onStarted={() => (warmUp ? setWarm(true) : setClipOn(index))}
        />
      )}
    </div>
  )
}

/** The longest a question waits for its clip, so a bad connection can't hold up the game. */
const CLIP_WAIT_MS = 20_000
/** The same when an ad comes first. YouTube can show two in a row, which took almost 50 s in a test. */
const AD_WAIT_MS = 60_000

/** Moves the game along on its own: intro → answering, and answering → reveal when time is up or everyone answered. */
function useHostEngine(pin: string, game: Game | null, quiz: Quiz | undefined, clipWait: number) {
  const done = useRef(new Set<string>())
  const latest = useRef(game)
  latest.current = game

  const status = game?.status
  const index = game?.current?.index
  const startedAt = game?.current?.startedAt
  const playerCount = Object.keys(game?.players ?? {}).length
  const answerCount = index == null ? 0 : Object.keys(game?.answers?.[index] ?? {}).filter((id) => game?.players?.[id]).length

  // intro → question. With a video clip, the answers only open once the clip is playing.
  const intro = useRef({ index: -1, since: 0 })
  useEffect(() => {
    if (status !== 'intro' || index == null || !quiz) return
    const key = `open-${index}`
    if (done.current.has(key)) return
    if (intro.current.index !== index) intro.current = { index, since: performance.now() }
    const ms = intro.current.since + INTRO_MS + clipWait - performance.now()
    const t = setTimeout(() => {
      done.current.add(key)
      openAnswers(pin)
    }, Math.max(0, ms))
    return () => clearTimeout(t)
  }, [status, index, quiz, pin, clipWait])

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

function Lobby({ pin, game, quiz, clipSlot }: { pin: string; game: Game; quiz: Quiz; clipSlot?: ClipSlotRef }) {
  const players = Object.entries(game.players ?? {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt)
  const joinUrl = `${location.origin}${location.pathname}#/join/${pin}`
  const [qr, setQr] = useState('')
  useEffect(() => {
    QRCode.toDataURL(joinUrl, { margin: 1, width: 360, color: { dark: '#141B3A', light: '#FFFFFF' } }).then(setQr)
  }, [joinUrl])
  const isLocalhost = ['localhost', '127.0.0.1'].includes(location.hostname)

  // a little "pop" each time someone new arrives
  const count = useRef(players.length)
  useEffect(() => {
    if (players.length > count.current) sfx.join()
    count.current = players.length
  }, [players.length])

  return (
    <div className="flex flex-1 flex-col items-center px-4 py-8">
      <h1 className="text-center text-2xl font-bold text-snow/80">{quiz.title}</h1>
      <div className="mt-4 flex flex-col flex-wrap items-center justify-center gap-6 sm:flex-row">
        <div className="rounded-3xl bg-white px-8 py-5 text-center text-night shadow-2xl">
          <p className="font-bold text-night/60">
            Join at <span className="text-crimson">{(location.host + location.pathname).replace(/\/$/, '')}</span> with Game PIN
          </p>
          <p className="text-6xl font-extrabold tracking-[0.15em] sm:text-7xl">{pin}</p>
        </div>
        {qr && <img src={qr} alt="QR code to join" className="h-40 w-40 rounded-2xl bg-white p-2 shadow-2xl" />}
        {clipSlot && (
          <div className="text-center">
            <p className="mb-1 font-bold text-snow/70">🎬 Getting the videos ready…</p>
            <div ref={clipSlot} className={SMALL_SLOT} />
          </div>
        )}
      </div>
      {isLocalhost && (
        <p className="mt-3 max-w-md text-center text-sm text-sun">
          Phones can't open "localhost". Open this screen using your computer's Network address (shown when you ran npm run dev) so the QR code works.
        </p>
      )}

      <div className="mt-8 flex w-full max-w-4xl items-center justify-between">
        <span className="rounded-xl bg-white/10 px-3 py-1 text-xl font-bold">👥 {players.length}</span>
        <Button
          variant="sun"
          className="px-8 py-3 text-xl"
          disabled={!players.length}
          onClick={() => {
            sfx.whoosh()
            showIntro(pin, quiz, 0)
          }}
        >
          Start
        </Button>
      </div>

      {!players.length && <p className="mt-10 animate-pulse text-xl font-semibold text-snow/70">Waiting for players…</p>}
      <ul className="mt-6 flex max-w-4xl flex-wrap justify-center gap-3">
        {players.map(([id, p]) => (
          <li key={id} className="animate-[kh-pop_0.35s_ease-out]">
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

// Where a video clip goes: as big as fits with the title and the answers still on screen.
const CLIP_SLOT = 'aspect-video w-[min(56vw,calc((100vh-420px)*16/9))] min-w-[min(360px,50vw)] rounded-2xl bg-black/40'
// For ads and for getting the player ready. YouTube asks for at least 200 × 200 pixels.
const SMALL_SLOT = 'aspect-video h-[200px] shrink-0 rounded-2xl bg-black/40'
type ClipSlotRef = (el: HTMLElement | null) => void

/** A question's picture. It only takes the height that is left, so the answers always stay on screen. */
function Picture({ src, className }: { src: string; className: string }) {
  return (
    <div className="relative min-h-[120px] min-w-[200px] flex-1 self-stretch">
      <img src={src} alt="" className={`absolute inset-0 m-auto rounded-2xl object-contain ${className}`} />
    </div>
  )
}

function Intro({ game, quiz, clipSlot, waiting, onSkipClip }: {
  game: Game
  quiz: Quiz
  clipSlot: ClipSlotRef
  waiting: boolean
  onSkipClip: () => void
}) {
  const cur = game.current!
  const hasClip = !!quiz.questions[cur.index].video
  const [late, setLate] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLate(true), INTRO_MS + 300)
    return () => clearTimeout(t)
  }, [])
  useEffect(() => {
    if (cur.index > 0) sfx.whoosh()
  }, [cur.index])
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="animate-[kh-rise_0.4s_ease-out] text-2xl font-bold text-sun">Question {cur.index + 1} of {game.total}</p>
      <h1 className={`max-w-4xl animate-[kh-pop_0.5s_ease-out] font-extrabold ${hasClip ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-6xl'}`}>{cur.text}</h1>
      {/* The clip already runs here, so it's in full swing when the answers open. */}
      {hasClip && <div ref={clipSlot} className={CLIP_SLOT} />}
      {late && waiting ? (
        // Leaves room above for the player's own "Click the video" hint.
        <div className="mt-4 flex items-center gap-3 text-lg font-bold text-snow/80">
          <span className="animate-pulse">Waiting for the video…</span>
          <Button variant="ghost" onClick={onSkipClip}>Start without it</Button>
        </div>
      ) : (
        <div className={`h-3 w-64 overflow-hidden rounded-full bg-white/15 ${hasClip ? 'my-4' : ''}`}>
          <div className="h-full origin-left animate-[kh-grow_3.5s_linear_forwards] rounded-full bg-sun" />
        </div>
      )}
    </div>
  )
}

function QuestionView({ pin, game, quiz, clipSlot }: { pin: string; game: Game; quiz: Quiz; clipSlot: ClipSlotRef }) {
  const cur = game.current!
  const hasClip = !!quiz.questions[cur.index].video
  const left = useCountdown(cur.startedAt, cur.timeLimit)
  const players = Object.keys(game.players ?? {})
  const answered = Object.keys(game.answers?.[cur.index] ?? {}).filter((id) => game.players?.[id]).length
  const secs = Math.ceil(left)

  // tick for the last 5 seconds, a stab when time runs out
  const lastSec = useRef(secs)
  useEffect(() => {
    if (secs !== lastSec.current && cur.startedAt != null) {
      if (secs === 0) sfx.timeUp()
      else if (secs <= 5) sfx.tick(secs <= 3)
    }
    lastSec.current = secs
  }, [secs, cur.startedAt])

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
      <h1 className="animate-[kh-rise_0.35s_ease-out] rounded-2xl bg-white px-6 py-4 text-center text-3xl font-extrabold text-night shadow-xl sm:text-4xl">
        {cur.text}
      </h1>
      <div className="flex flex-1 items-center justify-between gap-4">
        <div
          className={`grid h-24 w-24 place-items-center rounded-full text-5xl font-extrabold shadow-xl transition-colors ${
            secs <= 5 ? 'animate-[kh-pulse_1s_ease-in-out_infinite] bg-crimson' : 'bg-night-soft ring-4 ring-sun'
          }`}
        >
          {secs}
        </div>
        {hasClip ? (
          <div ref={clipSlot} className={CLIP_SLOT} />
        ) : cur.imageUrl ? (
          <Picture src={cur.imageUrl} className="max-h-[min(100%,32vh)] max-w-[50vw] animate-[kh-pop_0.4s_ease-out]" />
        ) : (
          <div />
        )}
        <div className="text-center">
          <div key={answered} className="animate-[kh-pop_0.3s_ease-out] text-5xl font-extrabold">{answered}</div>
          <div className="font-bold text-snow/70">of {players.length} answered</div>
          <Button variant="ghost" className="mt-2" onClick={() => revealAnswer(pin, game, quiz)}>Skip</Button>
        </div>
      </div>
      <TimerBar left={left} total={cur.timeLimit} />
      <div className="grid gap-3 sm:grid-cols-2">
        {cur.answers.map(
          (a, i) =>
            a && (
              <AnswerTile
                key={i}
                index={i}
                text={a}
                big={!hasClip}
                className={`animate-[kh-rise_0.4s_ease-out_both] ${hasClip ? '[&>span]:text-2xl' : ''}`}
                style={{ animationDelay: `${i * 90}ms` }}
              />
            ),
        )}
      </div>
    </div>
  )
}

function Reveal({ pin, game, adSlot }: { pin: string; game: Game; adSlot?: ClipSlotRef }) {
  const cur = game.current!
  const res = game.results?.[cur.index]
  const max = Math.max(1, ...(res?.counts ?? [0]))
  const last = cur.index + 1 >= game.total
  const players = Object.keys(game.players ?? {}).length
  const right = Object.values(game.scores ?? {}).filter((s) => s.lastCorrect).length
  useEffect(() => sfx.reveal(), [cur.index])
  return (
    <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
      <div className="flex items-center gap-4">
        <h1 className="flex-1 rounded-2xl bg-white px-6 py-4 text-center text-3xl font-extrabold text-night shadow-xl">{cur.text}</h1>
        <Button variant="sun" className="px-8 py-3 text-xl" onClick={() => (last ? setStatus(pin, 'podium') : setStatus(pin, 'leaderboard'))}>
          {last ? 'Results 🏆' : 'Next'}
        </Button>
      </div>
      <p className="text-center text-xl font-bold text-snow/80">
        {right} of {players} got it right{players > 0 && right === players ? ' — everyone! 🎉' : ''}
      </p>
      {(cur.imageUrl || adSlot) && (
        <div className="flex flex-1 flex-wrap items-center justify-center gap-4">
          {cur.imageUrl && <Picture src={cur.imageUrl} className="max-h-[min(100%,28vh)] max-w-full" />}
          {adSlot && <div ref={adSlot} className={`${SMALL_SLOT} mb-7`} />}
        </div>
      )}
      <div className="mt-auto grid gap-3 sm:grid-cols-2">
        {cur.answers.map((a, i) => {
          if (!a) return null
          const ok = !!res?.correct?.includes(i)
          return (
            <AnswerTile
              key={i}
              index={i}
              text={a}
              big={!adSlot}
              count={res?.counts?.[i] ?? 0}
              maxCount={max}
              state={ok ? 'correct' : 'wrong'}
              className={ok ? 'animate-[kh-pulse_1.2s_ease-in-out_2]' : ''}
            />
          )
        })}
      </div>
    </div>
  )
}

function Leaderboard({ pin, game, quiz, adSlot }: { pin: string; game: Game; quiz: Quiz; adSlot?: ClipSlotRef }) {
  const ranked = useMemo(() => ranking(game), [game])
  const before = useMemo(() => previousRanks(game), [game])
  const top = ranked.slice(0, 5)
  const next = game.current!.index + 1
  useEffect(() => sfx.swish(), [])
  return (
    <div className="flex flex-1 flex-col items-center gap-6 px-4 py-8">
      <div className="flex w-full max-w-3xl items-center justify-between">
        <h1 className="text-4xl font-extrabold">Scoreboard</h1>
        <Button variant="sun" className="px-8 py-3 text-xl" onClick={() => showIntro(pin, quiz, next)}>Next</Button>
      </div>
      <div className="flex w-full flex-col items-center justify-center gap-6 sm:flex-row sm:items-start">
        <ol className="flex w-full max-w-3xl flex-col gap-3">
          {top.map((p, i) => (
            <ScoreRow key={p.id} rank={p.rank} name={p.name} score={p.score} gained={p.lastPoints} streak={p.streak} moved={(before[p.id] ?? p.rank) - p.rank} delay={i * 120} />
          ))}
        </ol>
        {adSlot && <div ref={adSlot} className={`${SMALL_SLOT} mb-7`} />}
      </div>
      {ranked.length > 5 && <p className="text-snow/60">+ {ranked.length - 5} more players</p>}
    </div>
  )
}

function ScoreRow(props: { rank: number; name: string; score: number; gained: number; streak: number; moved: number; delay: number }) {
  const shown = useCountUp(props.score, props.score - props.gained, 1000)
  return (
    <li
      className="flex animate-[kh-slide_0.45s_ease-out_both] items-center gap-4 rounded-2xl bg-white px-5 py-3 text-night shadow-lg"
      style={{ animationDelay: `${props.delay}ms` }}
    >
      <span className="w-8 text-2xl font-extrabold text-night/50">{props.rank}</span>
      <span className="flex-1 truncate text-2xl font-bold">{props.name}</span>
      {props.moved > 0 && <span className="font-bold text-[#13854B]" aria-label={`up ${props.moved}`}>▲{props.moved}</span>}
      {props.moved < 0 && <span className="font-bold text-crimson" aria-label={`down ${-props.moved}`}>▼{-props.moved}</span>}
      {props.streak >= 2 && <span className="rounded-lg bg-sun/20 px-2 font-bold text-[#B8740A]">🔥 {props.streak}</span>}
      {props.gained > 0 && <span className="text-sm font-bold text-night/50">+{props.gained}</span>}
      <span className="w-20 text-right text-2xl font-extrabold tabular-nums">{shown}</span>
    </li>
  )
}

function Podium({ game, quiz, onEnd }: { game: Game; quiz: Quiz; onEnd: () => void }) {
  const ranked = ranking(game)
  const [first, second, third] = ranked
  // Reveal 3rd, then 2nd, then a drum roll and the winner.
  const [stage, setStage] = useState(0)
  useEffect(() => {
    const ts = [
      setTimeout(() => {
        setStage(1)
        sfx.placeHit()
      }, 600),
      setTimeout(() => {
        setStage(2)
        sfx.placeHit(true)
      }, 1900),
      setTimeout(() => {
        setStage(3)
        sfx.drumroll(1.6)
      }, 3000),
      setTimeout(() => {
        setStage(4)
        sfx.fanfare()
      }, 4700),
      // victory music keeps playing on the final screen
      setTimeout(() => playMusic('podium'), 6800),
    ]
    return () => {
      ts.forEach(clearTimeout)
      playMusic(null)
    }
  }, [])

  const spots = [
    { p: second, show: stage >= 2, h: 'h-40', medal: '🥈', color: 'bg-[#C9CED8]' },
    { p: first, show: stage >= 4, h: 'h-56', medal: '🥇', color: 'bg-sun' },
    { p: third, show: stage >= 1, h: 'h-28', medal: '🥉', color: 'bg-[#D08A4E]' },
  ]
  const download = () => {
    const date = new Date().toISOString().slice(0, 10)
    downloadFile(`kahood-${quiz.title.replace(/[^\w]+/g, '-')}-${date}.csv`, resultsCsv(game, quiz), 'text/csv;charset=utf-8')
  }
  return (
    <div className="flex flex-1 flex-col items-center justify-end gap-6 px-4 pt-8">
      {stage >= 4 && <Confetti />}
      <h1 className="text-4xl font-extrabold">{game.title}</h1>
      <p className="h-8 text-xl font-bold text-sun">{stage === 3 ? 'And the winner is…' : ''}</p>
      <div className="flex w-full max-w-3xl items-end justify-center gap-3">
        {spots.map(({ p, show, h, medal, color }, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-2">
            <div className={`flex flex-col items-center gap-1 transition-all duration-500 ${p && show ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'}`}>
              {p && (
                <>
                  <span className="text-5xl">{medal}</span>
                  <span className="max-w-full truncate text-2xl font-extrabold">{p.name}</span>
                  <span className="font-bold text-snow/70">{p.score} pts</span>
                </>
              )}
            </div>
            <div className={`${h} w-full origin-bottom animate-[kh-grow-up_0.6s_ease-out_both] rounded-t-2xl ${p ? color : 'bg-white/10'} shadow-xl`} />
          </div>
        ))}
      </div>
      <div className="mb-8 flex flex-wrap justify-center gap-3">
        <Button variant="ghost" onClick={download}>⤓ Results (CSV)</Button>
        <Link to="/quizzes"><Button variant="ghost">Back to quizzes</Button></Link>
        <Button onClick={onEnd}>End game</Button>
      </div>
    </div>
  )
}
