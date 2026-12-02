import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Modal, TopBar } from '../components/ui'
import { importSharedQuiz, shareQuiz } from '../lib/quizShare'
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

  // share-by-code
  const [shared, setShared] = useState<{ title: string; code?: string; error?: string } | null>(null)
  const share = async (q: Quiz) => {
    setShared({ title: q.title })
    try {
      setShared({ title: q.title, code: await shareQuiz(q) })
    } catch (e) {
      setShared({ title: q.title, error: (e as Error).message })
    }
  }
  const [getting, setGetting] = useState(false)
  const [code, setCode] = useState('')
  const [getMsg, setGetMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const getByCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setGetMsg('')
    try {
      const title = await importSharedQuiz(code)
      setGetting(false)
      setCode('')
      alert(`Added "${title}" to your quizzes.`)
    } catch (err) {
      setGetMsg((err as Error).message)
    } finally {
      setBusy(false)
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
        {isFirebaseConfigured && (
          <Button variant="ghost" onClick={() => setGetting(true)}>Get by code</Button>
        )}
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
                  {isFirebaseConfigured && (
                    <Button variant="ghost" onClick={() => share(q)} aria-label="Share with a code" title="Share with a code">🔗</Button>
                  )}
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
        {shared && (
          <Modal title="Share quiz" onClose={() => setShared(null)}>
            <p className="text-night/70">"{shared.title}"</p>
            {shared.error ? (
              <p className="mt-3 font-semibold text-crimson">Couldn't share: {shared.error}</p>
            ) : shared.code ? (
              <>
                <p className="mt-4 text-center text-5xl font-extrabold tracking-[0.2em]">{shared.code}</p>
                <p className="mt-3 text-sm text-night/70">
                  On the other device, open Kahood → My quizzes → <b>Get by code</b> and type this code. Sharing again later updates the same code.
                </p>
                <button
                  className="mt-4 w-full rounded-xl bg-night py-2 font-bold text-white"
                  onClick={() => navigator.clipboard?.writeText(shared.code!)}
                >
                  Copy code
                </button>
              </>
            ) : (
              <p className="mt-4 animate-pulse text-center font-semibold">Creating code…</p>
            )}
          </Modal>
        )}
        {getting && (
          <Modal title="Get a quiz by code" onClose={() => setGetting(false)}>
            <form onSubmit={getByCode}>
              <input
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="e.g. K7MP2Q"
                aria-label="Share code"
                className="w-full rounded-xl border-2 border-night/15 px-4 py-3 text-center text-3xl font-extrabold tracking-[0.2em] outline-none placeholder:text-xl placeholder:tracking-normal focus:border-crimson"
              />
              {getMsg && <p className="mt-2 text-center font-semibold text-crimson">{getMsg}</p>}
              <button disabled={busy || code.trim().length < 6} className="mt-3 w-full rounded-xl bg-crimson py-3 text-lg font-bold text-white disabled:opacity-40">
                {busy ? 'Getting…' : 'Add to my quizzes'}
              </button>
            </form>
          </Modal>
        )}
      </main>
    </div>
  )
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quiz'
