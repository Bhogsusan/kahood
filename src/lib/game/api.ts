import { get, onValue, ref, remove, serverTimestamp, set, update } from 'firebase/database'
import { useEffect, useState } from 'react'
import { ensureUser, fb } from '../firebase'
import type { Quiz } from '../types'
import { scoreQuestion } from './scoring'
import type { CurrentQuestion, Game } from './types'

const gamePath = (pin: string) => `games/${pin}`
const randomPin = () => String(Math.floor(100000 + Math.random() * 900000))

// Remember the game this browser is hosting, so the host can get back to it after closing the tab.
const HOSTING_KEY = 'kahood.hosting'
export const lastHostedPin = () => {
  try {
    return localStorage.getItem(HOSTING_KEY)
  } catch {
    return null
  }
}
const rememberHosting = (pin: string | null) => {
  try {
    if (pin) localStorage.setItem(HOSTING_KEY, pin)
    else localStorage.removeItem(HOSTING_KEY)
  } catch {
    /* private mode */
  }
}

/** The PIN of a game this browser is still hosting, if any. */
export async function findActiveHostedGame(): Promise<{ pin: string; title: string } | null> {
  const pin = lastHostedPin()
  if (!pin) return null
  const user = await ensureUser()
  const game = (await get(ref(fb().db, gamePath(pin)))).val() as Game | null
  if (!game || game.hostId !== user.uid) {
    rememberHosting(null)
    return null
  }
  return { pin, title: game.title }
}

// ---------- host ----------

/** Creates a game with a fresh 6-digit PIN. The full quiz (with answers) is stored where only the host can read it. */
export async function createGame(quiz: Quiz): Promise<string> {
  const user = await ensureUser()
  const { db } = fb()
  const game: Game = {
    hostId: user.uid,
    title: quiz.title,
    total: quiz.questions.length,
    createdAt: serverTimestamp() as unknown as number,
    status: 'lobby',
  }
  for (let attempt = 0; attempt < 8; attempt++) {
    const pin = randomPin()
    try {
      // Fails with permission-denied if someone else already owns this PIN.
      await update(ref(db), { [gamePath(pin)]: game, [`secrets/${pin}`]: { quiz } })
      rememberHosting(pin)
      return pin
    } catch (e) {
      if (attempt === 7) throw e
    }
  }
  throw new Error('Could not create a game')
}

export async function loadHostQuiz(pin: string): Promise<Quiz | null> {
  await ensureUser()
  const snap = await get(ref(fb().db, `secrets/${pin}/quiz`))
  return snap.val()
}

export function publicQuestion(quiz: Quiz, index: number): CurrentQuestion {
  const q = quiz.questions[index]
  // Drop empty optional answers but keep tile positions stable.
  const answers = q.answers.map((a) => a.trim())
  while (answers.length > 2 && !answers[answers.length - 1]) answers.pop()
  return { index, text: q.text, answers, timeLimit: q.timeLimit, ...(q.imageUrl ? { imageUrl: q.imageUrl } : {}) }
}

export async function showIntro(pin: string, quiz: Quiz, index: number) {
  await update(ref(fb().db, gamePath(pin)), { status: 'intro', current: publicQuestion(quiz, index) })
}

export async function openAnswers(pin: string) {
  await update(ref(fb().db, gamePath(pin)), { status: 'question', 'current/startedAt': serverTimestamp() })
}

/** Closes the question: scores everyone and reveals the correct answer. */
export async function revealAnswer(pin: string, game: Game, quiz: Quiz) {
  const cur = game.current
  if (!cur || game.status !== 'question' || cur.startedAt == null) return
  const q = quiz.questions[cur.index]
  const { scores, counts } = scoreQuestion({
    playerIds: Object.keys(game.players ?? {}),
    prev: game.scores ?? {},
    answers: game.answers?.[cur.index] ?? {},
    correct: q.correct,
    answerCount: cur.answers.length,
    startedAt: cur.startedAt,
    timeLimit: cur.timeLimit,
  })
  await update(ref(fb().db, gamePath(pin)), {
    status: 'reveal',
    scores,
    [`results/${cur.index}`]: { correct: q.correct, counts },
  })
}

export async function setStatus(pin: string, status: Game['status']) {
  await update(ref(fb().db, gamePath(pin)), { status })
}

export async function kickPlayer(pin: string, uid: string) {
  await update(ref(fb().db, gamePath(pin)), { [`players/${uid}`]: null, [`scores/${uid}`]: null, [`kicked/${uid}`]: true })
}

export async function endGame(pin: string) {
  const { db } = fb()
  await remove(ref(db, `secrets/${pin}`))
  await remove(ref(db, gamePath(pin)))
  if (lastHostedPin() === pin) rememberHosting(null)
}

// ---------- player ----------

export type JoinResult = { ok: true; uid: string } | { ok: false; reason: string }

export async function joinGame(pin: string, name: string): Promise<JoinResult> {
  const user = await ensureUser()
  const { db } = fb()
  const game = (await get(ref(db, gamePath(pin)))).val() as Game | null
  if (!game) return { ok: false, reason: `No game found with PIN ${pin}.` }
  if (game.kicked?.[user.uid]) return { ok: false, reason: 'The host removed you from this game.' }
  const taken = Object.entries(game.players ?? {}).some(
    ([id, p]) => id !== user.uid && p.name.trim().toLowerCase() === name.trim().toLowerCase(),
  )
  if (taken) return { ok: false, reason: 'That nickname is taken — try another.' }
  await set(ref(db, `${gamePath(pin)}/players/${user.uid}`), { name: name.trim(), joinedAt: serverTimestamp() })
  return { ok: true, uid: user.uid }
}

export async function submitAnswer(pin: string, index: number, choice: number) {
  const user = await ensureUser()
  await set(ref(fb().db, `${gamePath(pin)}/answers/${index}/${user.uid}`), { choice, at: serverTimestamp() })
}

// ---------- shared ----------

export type GameSub = { loading: boolean; game: Game | null; uid?: string; error?: string }

/** Live view of games/{pin}. */
export function useGame(pin: string): GameSub {
  const [state, setState] = useState<GameSub>({ loading: true, game: null })
  useEffect(() => {
    let unsub: (() => void) | undefined
    let alive = true
    ensureUser()
      .then((user) => {
        if (!alive) return
        unsub = onValue(
          ref(fb().db, gamePath(pin)),
          (s) => setState({ loading: false, game: s.val(), uid: user.uid }),
          (err) => setState({ loading: false, game: null, uid: user.uid, error: err.message }),
        )
      })
      .catch((err) => alive && setState({ loading: false, game: null, error: String(err.message ?? err) }))
    return () => {
      alive = false
      unsub?.()
    }
  }, [pin])
  return state
}
