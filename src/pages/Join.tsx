import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Logo from '../components/Logo'
import { isFirebaseConfigured } from '../lib/firebase'
import { joinGame } from '../lib/game/api'

const NAME_KEY = 'kahood.nickname'
const loadName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function Join() {
  const { pin: pinParam = '' } = useParams()
  const [pin, setPin] = useState(pinParam)
  const [name, setName] = useState(loadName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => setPin(pinParam), [pinParam])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(pin) || !name.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await joinGame(pin, name)
      if (!res.ok) {
        setError(res.reason)
        return
      }
      try {
        localStorage.setItem(NAME_KEY, name.trim())
      } catch {
        /* private mode */
      }
      navigate(`/play/${pin}`, { replace: true })
    } catch (err) {
      setError(`Couldn't join: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-full flex-col items-center justify-center bg-crimson px-4 py-10">
      <Logo className="w-56 text-white" />
      <form onSubmit={submit} className="mt-6 w-full max-w-sm rounded-2xl bg-white p-5 text-night shadow-2xl">
        {!isFirebaseConfigured && (
          <p className="mb-3 rounded-lg bg-sun/20 p-2 text-sm font-semibold">Live games aren't set up yet (Firebase config missing).</p>
        )}
        {!pinParam && (
          <input
            inputMode="numeric"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="Game PIN"
            aria-label="Game PIN"
            className="mb-2 w-full rounded-xl border-2 border-night/15 px-4 py-3 text-center text-2xl font-bold tracking-[0.3em] outline-none placeholder:tracking-normal focus:border-crimson"
          />
        )}
        {pinParam && <p className="text-center text-sm font-semibold text-night/60">Game PIN {pin}</p>}
        <input
          autoFocus
          maxLength={20}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your nickname"
          aria-label="Nickname"
          className="mt-2 w-full rounded-xl border-2 border-night/15 px-4 py-3 text-center text-2xl font-bold outline-none focus:border-crimson"
        />
        {error && <p className="mt-2 text-center font-semibold text-crimson">{error}</p>}
        <button
          disabled={busy || !name.trim() || !/^\d{6}$/.test(pin) || !isFirebaseConfigured}
          className="mt-3 w-full rounded-xl bg-night py-3 text-xl font-bold text-white disabled:opacity-40"
        >
          {busy ? 'Joining…' : 'OK, go!'}
        </button>
      </form>
      <Link to="/" className="mt-6 font-bold text-white/80 underline">Back</Link>
    </main>
  )
}
