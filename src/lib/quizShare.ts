import { get, ref, serverTimestamp, set } from 'firebase/database'
import { ensureUser, fb } from './firebase'
import { quizStore } from './quizStore'
import type { Quiz } from './types'

// Share a quiz to another device with a short code, e.g. "K7MP2Q".
// No look-alike characters (0/O, 1/I/L) so codes are easy to read aloud.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODES_KEY = 'kahood.shareCodes'

const randomCode = () => Array.from({ length: 6 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('')

function savedCodes(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(CODES_KEY) ?? '{}')
  } catch {
    return {}
  }
}
function saveCode(quizId: string, code: string) {
  try {
    localStorage.setItem(CODES_KEY, JSON.stringify({ ...savedCodes(), [quizId]: code }))
  } catch {
    /* private mode */
  }
}

/** Uploads the quiz and returns its share code. Re-sharing the same quiz updates the same code. */
export async function shareQuiz(quiz: Quiz): Promise<string> {
  const user = await ensureUser()
  const { db } = fb()
  const payload = { owner: user.uid, quiz, createdAt: serverTimestamp() }
  const existing = savedCodes()[quiz.id]
  if (existing) {
    try {
      await set(ref(db, `sharedQuizzes/${existing}`), payload)
      return existing
    } catch {
      /* code was taken over or removed — make a new one */
    }
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const code = randomCode()
    try {
      await set(ref(db, `sharedQuizzes/${code}`), payload)
      saveCode(quiz.id, code)
      return code
    } catch (e) {
      if (attempt === 5) throw e
    }
  }
  throw new Error('Could not create a share code')
}

/** Downloads a shared quiz into this browser's quiz list. Returns its title. */
export async function importSharedQuiz(rawCode: string): Promise<string> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (code.length !== 6) throw new Error('Codes are 6 letters/numbers.')
  await ensureUser()
  const snap = await get(ref(fb().db, `sharedQuizzes/${code}`))
  const data = snap.val() as { quiz?: Quiz } | null
  if (!data?.quiz) throw new Error(`No quiz found for code ${code}.`)
  // Firebase drops empty arrays/strings; make sure every field exists before saving.
  const quiz: Quiz = {
    ...data.quiz,
    description: data.quiz.description ?? '',
    questions: (data.quiz.questions ?? []).map((q) => ({ ...q, answers: q.answers ?? [], correct: q.correct ?? [0] })),
  }
  quizStore.importJson(JSON.stringify(quiz))
  return quiz.title
}
