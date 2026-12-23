/** Part of a YouTube video, in seconds. It streams from YouTube on the host screen. */
export type Clip = { id: string; start: number; end: number }

export type Question = {
  id: string
  text: string
  imageUrl?: string
  /** shown instead of the image while people answer */
  video?: Clip
  /** seconds */
  timeLimit: number
  /** 2–4 answers, in tile order: mountain, sun, moon, star */
  answers: string[]
  /** indexes into answers that are correct (at least one) */
  correct: number[]
}

export type Quiz = {
  id: string
  title: string
  description: string
  questions: Question[]
  createdAt: number
  updatedAt: number
}

export const TIME_LIMITS = [5, 10, 20, 30, 60, 90] as const
