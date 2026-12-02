import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import { ANSWER_KINDS, ANSWER_META, AnswerIcon } from '../components/answers'

export default function Home() {
  const [pin, setPin] = useState('')
  const navigate = useNavigate()
  const ok = /^\d{6}$/.test(pin)

  return (
    <main className="relative flex min-h-full flex-col items-center justify-center overflow-hidden bg-crimson px-4 py-10">
      <Ridges />
      <Logo className="relative w-full max-w-md text-white drop-shadow-lg" />
      <p className="relative mt-2 text-lg font-semibold text-white/90">Quiz night for the whole family</p>

      <form
        className="relative mt-8 w-full max-w-sm rounded-2xl bg-white p-5 text-night shadow-2xl"
        onSubmit={(e) => {
          e.preventDefault()
          if (ok) navigate(`/join/${pin}`)
        }}
      >
        <input
          inputMode="numeric"
          autoComplete="off"
          maxLength={6}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          placeholder="Game PIN"
          aria-label="Game PIN"
          className="w-full rounded-xl border-2 border-night/15 px-4 py-3 text-center text-2xl font-bold tracking-[0.3em] outline-none placeholder:tracking-normal focus:border-crimson"
        />
        <button
          disabled={!ok}
          className="mt-3 w-full rounded-xl bg-night py-3 text-xl font-bold text-white transition disabled:opacity-40"
        >
          Join
        </button>
      </form>

      <Link to="/quizzes" className="relative mt-6 font-bold text-white underline decoration-sun decoration-4 underline-offset-4">
        Host or create a quiz →
      </Link>

      <div className="relative mt-10 flex gap-3" aria-hidden>
        {ANSWER_KINDS.map((k) => (
          <span key={k} className={`grid h-10 w-10 place-items-center rounded-lg ${ANSWER_META[k].bg} text-white shadow ring-2 ring-white/30`}>
            <AnswerIcon kind={k} className="h-6 w-6" />
          </span>
        ))}
      </div>
    </main>
  )
}

function Ridges() {
  return (
    <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-48 w-full opacity-25" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden>
      <path d="M0 200 L0 140 L120 70 L190 120 L300 30 L420 130 L520 80 L640 150 L760 50 L880 120 L980 60 L1100 140 L1200 90 L1200 200 Z" fill="#B3121E" />
      <path d="M0 200 L0 170 L160 120 L280 170 L420 110 L560 175 L700 120 L860 180 L1000 130 L1200 170 L1200 200 Z" fill="#8E0D17" />
    </svg>
  )
}
