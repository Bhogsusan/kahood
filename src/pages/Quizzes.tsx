import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, TopBar } from '../components/ui'
import { isFirebaseConfigured } from '../lib/firebase'
import { createGame, endGame, findActiveHostedGame } from '../lib/game/api'
import type { Quiz } from '../lib/types'
import { downloadJson, newQuiz, quizStore, useQuizzes, validateQuiz } from '../lib/quizStore'

export default function Quizzes() {
  const quizzes = useQuizzes()
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)

  const [hosting, setHosting] = useState<string | null>(null)
  const [active, setActive] = useState<{ pin: string; title: string } | null>(null)
  useEffect(() => {
    if (isFirebaseConfigured) findActiveHostedGame().then(setActive).catch(() => setActive(null))
  }, [])
  const host = async (q: Quiz) => {
    setHosting(q.id)
    try {
      navigate(`/host/${await createGame(q)}`)
    } catch (e) {
      alert(`Couldn't start the game: ${(e as Error).message}`)
      setHosting(null)
    }
  }

  const create = () => navigate(`/quizzes/${quizStore.save(newQuiz()).id}`)

  const onImport = async (file: File) => {
    try {
      const n = quizStore.importJson(await file.text())
      alert(`Imported ${n} quiz${n === 1 ? '' : 'zes'}.`)
    } catch (e) {
      alert(`Couldn't import: ${(e as Error).message}`)
    }
  }

  return (
    <div className="min-h-full">
      <TopBar>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>Import</Button>
        <Button variant="ghost" disabled={!quizzes.length} onClick={() => downloadJson('kahood-quizzes.json', quizzes)}>
          Export all
        </Button>
        <Button variant="sun" onClick={create}>+ New quiz</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onImport(f)
            e.target.value = ''
          }}
        />
      </TopBar>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {active && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-sun p-4 text-night shadow-lg">
            <p className="flex-1 font-bold">
              "{active.title}" is still running · PIN {active.pin}
            </p>
            <Button variant="primary" onClick={() => navigate(`/host/${active.pin}`)}>Resume</Button>
            <Button
              variant="ghost"
              className="!text-night"
              onClick={async () => {
                if (!confirm('End this game for everyone?')) return
                await endGame(active.pin)
                setActive(null)
              }}
            >
              End it
            </Button>
          </div>
        )}
        <h1 className="text-3xl font-extrabold">My quizzes</h1>
        <p className="text-snow/70">Saved in this browser. Use Export to back them up or move them to another device.</p>

        {!quizzes.length && (
          <div className="mt-10 rounded-2xl border-2 border-dashed border-white/20 p-10 text-center">
            <p className="text-xl font-bold">No quizzes yet</p>
            <Button className="mt-4" variant="sun" onClick={create}>Make your first quiz</Button>
          </div>
        )}

        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((q) => {
            const issues = validateQuiz(q)
            return (
              <li key={q.id} className="flex flex-col rounded-2xl bg-night-soft p-4 shadow-lg ring-1 ring-white/10">
                <button className="text-left" onClick={() => navigate(`/quizzes/${q.id}`)}>
                  <h2 className="line-clamp-2 text-xl font-bold">{q.title || 'Untitled quiz'}</h2>
                  <p className="text-sm text-snow/60">
                    {q.questions.length} question{q.questions.length === 1 ? '' : 's'}
                    {issues.length > 0 && <span className="ml-2 text-sun">· {issues.length} to fix</span>}
                  </p>
                  {q.description && <p className="mt-2 line-clamp-2 text-sm text-snow/80">{q.description}</p>}
                </button>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Button
                    className="flex-1"
                    disabled={issues.length > 0 || !isFirebaseConfigured || hosting != null}
                    title={!isFirebaseConfigured ? 'Live games need Firebase set up first' : issues.length ? 'Fix the issues in this quiz first' : 'Start a live game'}
                    onClick={() => host(q)}
                  >
                    {hosting === q.id ? 'Starting…' : 'Host'}
                  </Button>
                  <Button variant="ghost" onClick={() => navigate(`/quizzes/${q.id}`)}>Edit</Button>
                  <Button variant="ghost" onClick={() => quizStore.duplicate(q.id)} aria-label="Duplicate">⧉</Button>
                  <Button variant="ghost" onClick={() => downloadJson(`${slug(q.title)}.json`, q)} aria-label="Export">⤓</Button>
                  <Button
                    variant="danger"
                    aria-label="Delete"
                    onClick={() => confirm(`Delete "${q.title}"? This can't be undone.`) && quizStore.remove(q.id)}
                  >
                    ✕
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      </main>
    </div>
  )
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quiz'
