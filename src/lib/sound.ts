import { useSyncExternalStore } from 'react'

// All sounds are synthesised with the Web Audio API — original, no audio files to download or license.

const MUTE_KEY = 'kahood.muted'
let ctx: AudioContext | null = null
let master: GainNode | null = null
let muted = (() => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
})()
const listeners = new Set<() => void>()

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.6
    master.connect(ctx.destination)
  }
  // Browsers start audio suspended until the page has been clicked; resume whenever we can.
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}

export function setMuted(m: boolean) {
  muted = m
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0')
  } catch {
    /* ignore */
  }
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.05)
  if (!m) audio()
  listeners.forEach((l) => l())
}

export function useMuted() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => muted,
  )
}

/** Call from any click handler so later sounds are allowed to play. */
export const unlockAudio = () => void audio()

type Wave = OscillatorType
function tone(freq: number, start: number, dur: number, { type = 'sine' as Wave, vol = 0.3, glideTo = 0 } = {}) {
  const c = audio()
  if (!c || !master || muted) return
  const t = c.currentTime + start
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(g).connect(master)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

function noise(start: number, dur: number, vol = 0.15, filterFreq = 1200) {
  const c = audio()
  if (!c || !master || muted) return
  const t = c.currentTime + start
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  f.frequency.value = filterFreq
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(master)
  src.start(t)
}

// Notes of a pentatonic scale (C D E G A) — bright and friendly.
const N = { C4: 261.6, D4: 293.7, E4: 329.6, G4: 392, A4: 440, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5 }

export const sfx = {
  /** someone joined the lobby */
  join() {
    tone(N.G5, 0, 0.12, { type: 'triangle', vol: 0.25 })
    tone(N.C6, 0.07, 0.15, { type: 'triangle', vol: 0.2 })
  },
  /** game / question starting */
  whoosh() {
    noise(0, 0.5, 0.12, 900)
    tone(N.C4, 0, 0.45, { type: 'sine', vol: 0.15, glideTo: N.C5 })
  },
  /** last seconds of the countdown */
  tick(urgent = false) {
    tone(urgent ? 1400 : 1000, 0, 0.05, { type: 'square', vol: 0.06 })
  },
  /** time is up — a small gong */
  gong() {
    tone(110, 0, 1.6, { type: 'sine', vol: 0.35 })
    tone(220.5, 0, 1.2, { type: 'sine', vol: 0.12 })
    tone(331, 0, 0.8, { type: 'sine', vol: 0.06 })
  },
  /** correct answer revealed */
  reveal() {
    ;[N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, i * 0.08, 0.35, { type: 'triangle', vol: 0.18 }))
  },
  /** scoreboard */
  swish() {
    noise(0, 0.25, 0.08, 2500)
  },
  /** podium drum roll */
  drumroll(seconds = 1.6) {
    for (let t = 0; t < seconds; t += 0.06) noise(t, 0.05, 0.05 + (t / seconds) * 0.1, 300)
  },
  /** podium winner */
  fanfare() {
    const seq: [number, number, number][] = [
      [N.G4, 0, 0.18], [N.C5, 0.18, 0.18], [N.E5, 0.36, 0.18], [N.G5, 0.54, 0.5],
      [N.E5, 0.9, 0.15], [N.G5, 1.05, 0.9],
    ]
    seq.forEach(([f, s, d]) => {
      tone(f, s, d, { type: 'triangle', vol: 0.22 })
      tone(f / 2, s, d, { type: 'sine', vol: 0.12 })
    })
    ;[N.C4, N.E4, N.G4].forEach((f) => tone(f, 1.05, 1.2, { type: 'sine', vol: 0.08 }))
  },
}

/** Short buzz on phones that support it (Android). */
export function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}
