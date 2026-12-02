export type GameStatus = 'lobby' | 'intro' | 'question' | 'reveal' | 'leaderboard' | 'podium'

/** What every device sees for the current question (never includes the correct answer). */
export type CurrentQuestion = {
  index: number
  text: string
  answers: string[]
  timeLimit: number
  imageUrl?: string
  /** server ms; set when answering opens */
  startedAt?: number
}

export type Player = { name: string; joinedAt: number }
export type Score = { score: number; streak: number; lastPoints: number; lastCorrect: boolean; answered: boolean }
export type Answer = { choice: number; at: number }
export type Result = { correct: number[]; counts: number[] }

/** games/{pin} in the Realtime Database */
export type Game = {
  hostId: string
  title: string
  total: number
  createdAt: number
  status: GameStatus
  current?: CurrentQuestion
  players?: Record<string, Player>
  scores?: Record<string, Score>
  answers?: Record<string, Record<string, Answer>>
  results?: Record<string, Result>
  kicked?: Record<string, true>
}

export const INTRO_MS = 3500
