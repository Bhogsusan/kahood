import { useCallback, useEffect, useState } from 'react'
import type { Question, Quiz } from './types'
import { newId } from './id'
import { SAMPLE_QUIZ } from './sampleQuiz'
import { CHRISTMAS_QUIZ } from './christmasQuiz'
import { CHRISTMAS_QUIZ_2 } from './christmasQuiz2'
import { BOLLYWOOD_SCENES_QUIZ, scenesOver, withoutScenes } from './bollywoodScenesQuiz'
import { MEGA_MIX_QUIZ } from './megaMixQuiz'

// Phase 1: quizzes live in this browser's localStorage, with JSON export/import for backup.
// Phase 2 will add Firebase sync so quizzes follow you between devices.
const KEY = 'kahood.quizzes.v1'
const SEEDED = 'kahood.seeded.v1'
// Built-in quizzes added after launch: each is added once per browser, even if the list already exists.
const EXTRA_SEEDS = [
  { key: 'kahood.seeded.mega-mix.v1', quiz: MEGA_MIX_QUIZ },
  { key: 'kahood.seeded.christmas.v1', quiz: CHRISTMAS_QUIZ },
  { key: 'kahood.seeded.christmas2.v1', quiz: CHRISTMAS_QUIZ_2 },
  ...(scenesOver() ? [] : [{ key: 'kahood.seeded.bollywood-scenes.v1', quiz: BOLLYWOOD_SCENES_QUIZ }]),
]
const EVENT = 'kahood:quizzes-changed'

function read(): Quiz[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      if (!localStorage.getItem(SEEDED)) {
        localStorage.setItem(SEEDED, '1')
        EXTRA_SEEDS.forEach((x) => localStorage.setItem(x.key, '1'))
        const seeded = [...EXTRA_SEEDS.map((x) => structuredClone(x.quiz)), structuredClone(SAMPLE_QUIZ)]
        localStorage.setItem(KEY, JSON.stringify(seeded))
        return seeded
      }
      return []
    }
    const parsed = JSON.parse(raw)
    const list: Quiz[] = Array.isArray(parsed) ? parsed : []
    let added = false
    for (const x of EXTRA_SEEDS) {
      if (localStorage.getItem(x.key)) continue
      localStorage.setItem(x.key, '1')
      if (!list.some((q) => q.id === x.quiz.id)) {
        list.unshift(structuredClone(x.quiz))
        added = true
      }
    }
    const kept = scenesOver() ? withoutScenes(list) : list
    if (added || kept !== list) localStorage.setItem(KEY, JSON.stringify(kept))
    return kept
  } catch {
    return []
  }
}

function write(quizzes: Quiz[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(quizzes))
  } catch (e) {
    alert('Could not save — browser storage is full or blocked.')
    throw e
  }
  window.dispatchEvent(new Event(EVENT))
}

export function newQuestion(): Question {
  return { id: newId(), text: '', timeLimit: 20, answers: ['', '', '', ''], correct: [0] }
}

export function newQuiz(): Quiz {
  const now = Date.now()
  return { id: newId(), title: 'Untitled quiz', description: '', questions: [newQuestion()], createdAt: now, updatedAt: now }
}

export const quizStore = {
  list: read,
  get: (id: string) => read().find((q) => q.id === id),
  save(quiz: Quiz) {
    const all = read()
    const next = { ...quiz, updatedAt: Date.now() }
    const i = all.findIndex((q) => q.id === quiz.id)
    if (i >= 0) all[i] = next
    else all.unshift(next)
    write(all)
    return next
  },
  remove(id: string) {
    write(read().filter((q) => q.id !== id))
  },
  duplicate(id: string) {
    const src = read().find((q) => q.id === id)
    if (!src) return
    const now = Date.now()
    const copy: Quiz = {
      ...structuredClone(src),
      id: newId(),
      title: `${src.title} (copy)`,
      questions: src.questions.map((q) => ({ ...structuredClone(q), id: newId() })),
      createdAt: now,
      updatedAt: now,
    }
    write([copy, ...read()])
    return copy
  },
  /** Imports quizzes from a JSON file (a single quiz or an array). Always assigns fresh ids. */
  importJson(text: string): number {
    const data = JSON.parse(text)
    const items: unknown[] = Array.isArray(data) ? data : [data]
    const valid = items.filter(isQuiz).map((q) => {
      const now = Date.now()
      return { ...q, id: newId(), createdAt: now, updatedAt: now, questions: q.questions.map((x) => ({ ...x, id: newId() })) }
    })
    if (!valid.length) throw new Error('No quizzes found in that file.')
    write([...valid, ...read()])
    return valid.length
  },
}

function isQuiz(x: unknown): x is Quiz {
  const q = x as Quiz
  return (
    !!q && typeof q.title === 'string' && Array.isArray(q.questions) &&
    q.questions.every((qq) => typeof qq.text === 'string' && Array.isArray(qq.answers) && Array.isArray(qq.correct))
  )
}

export function downloadJson(filename: string, data: unknown) {
  downloadFile(filename, JSON.stringify(data, null, 2), 'application/json')
}

export function downloadFile(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

export function useQuizzes() {
  const [quizzes, setQuizzes] = useState<Quiz[]>(read)
  const refresh = useCallback(() => setQuizzes(read()), [])
  useEffect(() => {
    window.addEventListener(EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [refresh])
  return quizzes
}

/** Returns a list of problems that would stop this quiz being hosted. */
export function validateQuiz(quiz: Quiz): string[] {
  const issues: string[] = []
  if (!quiz.title.trim()) issues.push('The quiz needs a title.')
  if (!quiz.questions.length) issues.push('Add at least one question.')
  quiz.questions.forEach((q, i) => {
    const n = i + 1
    if (!q.text.trim()) issues.push(`Question ${n} has no text.`)
    const filled = q.answers.filter((a) => a.trim()).length
    if (filled < 2) issues.push(`Question ${n} needs at least 2 answers.`)
    if (!q.correct.some((c) => q.answers[c]?.trim())) issues.push(`Question ${n} needs a correct answer marked.`)
    if (q.video && q.video.end <= q.video.start) issues.push(`Question ${n}: the video clip must end after it starts.`)
  })
  return issues
}
