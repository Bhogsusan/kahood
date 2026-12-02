import type { Answer, Game, Score } from './types'

/** Correct answers earn 500–1000 points: the faster, the more. */
export function speedPoints(elapsedMs: number, limitSec: number) {
  const t = Math.min(Math.max(elapsedMs / (limitSec * 1000), 0), 1)
  return Math.round(1000 * (1 - t / 2))
}

/** +100 for each correct answer in a row after the first, up to +500. */
export const streakBonus = (streak: number) => Math.min(Math.max(streak - 1, 0), 5) * 100

export function scoreQuestion(opts: {
  playerIds: string[]
  prev: Record<string, Score>
  answers: Record<string, Answer>
  correct: number[]
  answerCount: number
  startedAt: number
  timeLimit: number
}) {
  const counts = Array(opts.answerCount).fill(0) as number[]
  const scores: Record<string, Score> = {}
  for (const id of opts.playerIds) {
    const before = opts.prev[id] ?? { score: 0, streak: 0, lastPoints: 0, lastCorrect: false, answered: false }
    const a = opts.answers[id]
    if (a && a.choice >= 0 && a.choice < counts.length) counts[a.choice]++
    const isCorrect = !!a && opts.correct.includes(a.choice)
    const streak = isCorrect ? before.streak + 1 : 0
    const points = isCorrect ? speedPoints(a.at - opts.startedAt, opts.timeLimit) + streakBonus(streak) : 0
    scores[id] = { score: before.score + points, streak, lastPoints: points, lastCorrect: isCorrect, answered: !!a }
  }
  return { scores, counts }
}

export type Ranked = { id: string; name: string; score: number; rank: number; lastPoints: number; streak: number }

/** Players sorted by score; equal scores share a rank. */
export function ranking(game: Game): Ranked[] {
  const players = game.players ?? {}
  const scores = game.scores ?? {}
  const list = Object.entries(players).map(([id, p]) => ({
    id,
    name: p.name,
    score: scores[id]?.score ?? 0,
    lastPoints: scores[id]?.lastPoints ?? 0,
    streak: scores[id]?.streak ?? 0,
    rank: 0,
  }))
  list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
  list.forEach((p, i) => (p.rank = i > 0 && p.score === list[i - 1].score ? list[i - 1].rank : i + 1))
  return list
}

/** Each player's rank before the latest question's points were added — used to show ↑/↓ movement. */
export function previousRanks(game: Game): Record<string, number> {
  const prevScores = Object.fromEntries(
    Object.entries(game.scores ?? {}).map(([id, s]) => [id, { ...s, score: s.score - s.lastPoints }]),
  )
  const out: Record<string, number> = {}
  for (const p of ranking({ ...game, scores: prevScores })) out[p.id] = p.rank
  return out
}
