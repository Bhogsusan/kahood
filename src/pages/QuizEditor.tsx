import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button, TopBar } from '../components/ui'
import ClipField from '../components/ClipField'
import { ANSWER_KINDS, ANSWER_META, AnswerIcon } from '../components/answers'
import { newQuestion, quizStore, validateQuiz } from '../lib/quizStore'
import { TIME_LIMITS, type Question, type Quiz } from '../lib/types'

export default function QuizEditor() {
  const { id = '' } = useParams()
  const [quiz, setQuiz] = useState<Quiz | undefined>(() => quizStore.get(id))
  const [sel, setSel] = useState(0)
  const [saved, setSaved] = useState(true)
  const first = useRef(true)

  // Autosave shortly after each change.
  useEffect(() => {
    if (!quiz) return
    if (first.current) {
      first.current = false
      return
    }
    setSaved(false)
    const t = setTimeout(() => {
      quizStore.save(quiz)
      setSaved(true)
    }, 400)
    return () => clearTimeout(t)
  }, [quiz])

  if (!quiz) {
    return (
      <div className="grid min-h-full place-items-center p-8 text-center">
        <div>
          <p className="text-2xl font-bold">Quiz not found</p>
          <Link to="/quizzes" className="mt-4 inline-block underline">Back to my quizzes</Link>
        </div>
      </div>
    )
  }

  const qs = quiz.questions
  const current = qs[Math.min(sel, qs.length - 1)]
  const issues = validateQuiz(quiz)

  const update = (patch: Partial<Quiz>) => setQuiz({ ...quiz, ...patch })
  const setQuestions = (questions: Question[]) => update({ questions })
  const updateQ = (patch: Partial<Question>) =>
    setQuestions(qs.map((q) => (q.id === current.id ? { ...q, ...patch } : q)))

  const addQuestion = () => {
    setQuestions([...qs, newQuestion()])
    setSel(qs.length)
  }
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= qs.length) return
    const next = [...qs]
    ;[next[i], next[j]] = [next[j], next[i]]
    setQuestions(next)
    setSel(j)
  }
  const removeQ = (i: number) => {
    if (qs.length === 1) return
    if (!confirm(`Delete question ${i + 1}?`)) return
    setQuestions(qs.filter((_, k) => k !== i))
    setSel(Math.max(0, i - 1))
  }
  const duplicateQ = (i: number) => {
    const next = [...qs]
    next.splice(i + 1, 0, { ...structuredClone(qs[i]), id: crypto.randomUUID() })
    setQuestions(next)
    setSel(i + 1)
  }

  const toggleCorrect = (i: number) => {
    const has = current.correct.includes(i)
    const correct = has ? current.correct.filter((c) => c !== i) : [...current.correct, i].sort()
    updateQ({ correct: correct.length ? correct : current.correct })
  }

  return (
    <div className="flex min-h-full flex-col">
      <TopBar>
        <span className="text-sm font-semibold text-white/80">{saved ? 'Saved ✓' : 'Saving…'}</span>
        <Link to="/quizzes"><Button variant="sun">Done</Button></Link>
      </TopBar>

      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <input
          value={quiz.title}
          onChange={(e) => update({ title: e.target.value })}
          placeholder="Quiz title"
          aria-label="Quiz title"
          className="w-full rounded-xl bg-transparent px-2 py-1 text-3xl font-extrabold outline-none ring-white/20 focus:ring-2"
        />
        <input
          value={quiz.description}
          onChange={(e) => update({ description: e.target.value })}
          placeholder="Description (optional)"
          aria-label="Quiz description"
          className="mt-1 w-full rounded-xl bg-transparent px-2 py-1 text-snow/80 outline-none ring-white/20 focus:ring-2"
        />

        <div className="mt-6 grid gap-6 md:grid-cols-[220px_1fr]">
          {/* Question list */}
          <aside>
            <ol className="flex gap-2 overflow-x-auto pb-2 md:flex-col md:overflow-visible">
              {qs.map((q, i) => (
                <li key={q.id} className="shrink-0 md:shrink">
                  <button
                    onClick={() => setSel(i)}
                    className={`w-40 rounded-xl p-3 text-left text-sm ring-2 transition md:w-full ${
                      q.id === current.id ? 'bg-night-soft ring-sun' : 'bg-night-soft/60 ring-transparent hover:ring-white/20'
                    }`}
                  >
                    <span className="font-bold text-snow/60">{i + 1}.</span>{' '}
                    <span className="line-clamp-2">{q.text || <em className="text-snow/40">Empty question</em>}</span>
                  </button>
                </li>
              ))}
            </ol>
            <Button variant="ghost" className="mt-2 w-full" onClick={addQuestion}>+ Add question</Button>
          </aside>

          {/* Current question */}
          <section className="rounded-2xl bg-night-soft p-4 shadow-lg ring-1 ring-white/10 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-snow/60">Question {qs.indexOf(current) + 1}</span>
              <div className="ml-auto flex flex-wrap gap-1">
                <Button variant="ghost" onClick={() => move(qs.indexOf(current), -1)} aria-label="Move up">↑</Button>
                <Button variant="ghost" onClick={() => move(qs.indexOf(current), 1)} aria-label="Move down">↓</Button>
                <Button variant="ghost" onClick={() => duplicateQ(qs.indexOf(current))} aria-label="Duplicate question">⧉</Button>
                <Button variant="danger" disabled={qs.length === 1} onClick={() => removeQ(qs.indexOf(current))}>Delete</Button>
              </div>
            </div>

            <textarea
              value={current.text}
              onChange={(e) => updateQ({ text: e.target.value })}
              placeholder="Type your question"
              aria-label="Question text"
              rows={2}
              maxLength={160}
              className="mt-3 w-full resize-none rounded-xl bg-white px-4 py-3 text-center text-2xl font-bold text-night outline-none focus:ring-4 focus:ring-sun"
            />

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 font-semibold">
                ⏱
                <select
                  value={current.timeLimit}
                  onChange={(e) => updateQ({ timeLimit: Number(e.target.value) })}
                  className="rounded-lg bg-white/10 px-2 py-1 outline-none"
                >
                  {TIME_LIMITS.map((t) => <option key={t} value={t} className="text-night">{t} sec</option>)}
                </select>
              </label>
              <Button variant="ghost" onClick={() => updateQ({ answers: ['True', 'False'], correct: [0] })}>Make True / False</Button>
              {current.answers.length < 4 && (
                <Button variant="ghost" onClick={() => updateQ({ answers: [...current.answers, ''] })}>+ Answer</Button>
              )}
            </div>

            <input
              value={current.imageUrl ?? ''}
              onChange={(e) => updateQ({ imageUrl: e.target.value || undefined })}
              placeholder="Image link (optional) — paste a https:// image URL"
              aria-label="Image link"
              className="mt-3 w-full rounded-xl bg-white/10 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sun"
            />
            {current.imageUrl && (
              <img src={current.imageUrl} alt="" className="mx-auto mt-3 max-h-48 rounded-xl object-contain" />
            )}
            <ClipField key={current.id} clip={current.video} onChange={(video) => updateQ({ video })} />

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {current.answers.map((a, i) => {
                const kind = ANSWER_KINDS[i]
                const isCorrect = current.correct.includes(i)
                return (
                  <div key={i} className={`flex items-center gap-2 rounded-xl p-2 text-white ${ANSWER_META[kind].bg}`}>
                    <AnswerIcon kind={kind} className="h-8 w-8 shrink-0" />
                    <input
                      value={a}
                      onChange={(e) => updateQ({ answers: current.answers.map((x, k) => (k === i ? e.target.value : x)) })}
                      placeholder={`Answer ${i + 1}${i >= 2 ? ' (optional)' : ''}`}
                      aria-label={`Answer ${i + 1}`}
                      maxLength={75}
                      className="min-w-0 flex-1 bg-transparent px-1 py-2 text-lg font-bold outline-none placeholder:text-white/60"
                    />
                    <button
                      onClick={() => toggleCorrect(i)}
                      aria-pressed={isCorrect}
                      aria-label={isCorrect ? 'Correct answer' : 'Mark as correct'}
                      title={isCorrect ? 'Correct answer' : 'Mark as correct'}
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-white text-xl font-black ${isCorrect ? 'bg-white text-green-600' : 'bg-transparent text-transparent hover:text-white/50'}`}
                    >
                      ✓
                    </button>
                    {current.answers.length > 2 && i >= 2 && (
                      <button
                        aria-label={`Remove answer ${i + 1}`}
                        className="px-1 text-white/70 hover:text-white"
                        onClick={() =>
                          updateQ({
                            answers: current.answers.filter((_, k) => k !== i),
                            correct: current.correct.filter((c) => c !== i).map((c) => (c > i ? c - 1 : c)).concat(
                              current.correct.filter((c) => c !== i).length ? [] : [0],
                            ),
                          })
                        }
                      >
                        ✕
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <p className="mt-2 text-sm text-snow/60">Tap ✓ to mark the correct answer. You can mark more than one.</p>
          </section>
        </div>

        {issues.length > 0 && (
          <div className="mt-6 rounded-2xl bg-sun/15 p-4 ring-1 ring-sun/40">
            <p className="font-bold text-sun">Before you can host this quiz:</p>
            <ul className="mt-1 list-inside list-disc text-sm">
              {issues.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
