import { useSyncExternalStore } from 'react'

// All sounds are synthesised with the Web Audio API — original, no audio files to download or license.

const MUTE_KEY = 'kahood.muted'
let ctx: AudioContext | null = null
let master: GainNode | null = null
let musicBus: GainNode | null = null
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
    musicBus = ctx.createGain()
    musicBus.gain.value = 0.35
    musicBus.connect(master)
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
function tone(
  freq: number,
  start: number,
  dur: number,
  { type = 'sine' as Wave, vol = 0.3, glideTo = 0, out = undefined as AudioNode | undefined } = {},
) {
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
  osc.connect(g).connect(out ?? master)
  osc.start(t)
  osc.stop(t + dur + 0.05)
}

function noise(start: number, dur: number, vol = 0.15, filterFreq = 1200, filterType: BiquadFilterType = 'bandpass', out?: AudioNode) {
  const c = audio()
  if (!c || !master || muted) return
  const t = c.currentTime + start
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = filterType
  f.frequency.value = filterFreq
  const g = c.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(f).connect(g).connect(out ?? master)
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
  /** time is up — a punchy game-show stab: "ba-DAMM" with a crash */
  timeUp() {
    const chord = [N.C4, N.E4, N.G4, N.C5]
    chord.forEach((f) => tone(f, 0, 0.12, { type: 'sawtooth', vol: 0.07 }))
    chord.forEach((f) => tone(f * 0.944, 0.16, 0.9, { type: 'sawtooth', vol: 0.08, glideTo: f * 0.84 }))
    tone(65.4, 0.16, 0.7, { type: 'sine', vol: 0.5, glideTo: 40 })
    noise(0.16, 0.9, 0.18, 5000, 'highpass')
    noise(0.16, 0.25, 0.25, 200, 'lowpass')
  },
  /** correct answer revealed */
  reveal() {
    ;[N.C5, N.E5, N.G5, N.C6].forEach((f, i) => tone(f, i * 0.08, 0.35, { type: 'triangle', vol: 0.18 }))
  },
  /** scoreboard */
  swish() {
    noise(0, 0.25, 0.08, 2500)
  },
  /** podium: a place is revealed (3rd, 2nd) — a deep boom with a bright chord */
  placeHit(high = false) {
    tone(150, 0, 0.35, { type: 'sine', vol: 0.8, glideTo: 45 })
    noise(0, 0.2, 0.25, 180, 'lowpass')
    noise(0, 0.5, 0.08, 6000, 'highpass')
    const chord = high ? [N.D4, N.G4, N.D5] : [N.C4, N.E4, N.A4]
    chord.forEach((f) => tone(f, 0, 0.5, { type: 'square', vol: 0.05 }))
  },
  /** podium drum roll — a snare roll that speeds up and swells */
  drumroll(seconds = 1.6) {
    let t = 0
    while (t < seconds) {
      const p = t / seconds
      noise(t, 0.06, 0.06 + p * 0.2, 1800, 'bandpass')
      t += 0.09 - p * 0.05
    }
    tone(55, 0, seconds, { type: 'sine', vol: 0.15, glideTo: 110 })
  },
  /** podium winner — cymbal crash, timpani hits and a big triumphant chord */
  fanfare() {
    noise(0, 2.2, 0.3, 4500, 'highpass')
    ;[0, 0.12].forEach((s) => {
      tone(98, s, 0.5, { type: 'sine', vol: 0.8, glideTo: 60 })
      noise(s, 0.25, 0.3, 200, 'lowpass')
    })
    const seq: [number, number, number][] = [
      [N.G4, 0, 0.1], [N.G4, 0.12, 0.1], [N.C5, 0.24, 0.16], [N.E5, 0.42, 0.16], [N.G5, 0.6, 1.4],
    ]
    seq.forEach(([f, s0, d]) => {
      tone(f, s0, d, { type: 'sawtooth', vol: 0.07 })
      tone(f, s0, d, { type: 'triangle', vol: 0.18 })
    })
    ;[N.C4, N.E4, N.G4, N.C5].forEach((f) => tone(f, 0.6, 1.6, { type: 'square', vol: 0.035 }))
    tone(65.4, 0.6, 1.6, { type: 'triangle', vol: 0.4 })
    noise(0.6, 1.8, 0.2, 4500, 'highpass')
  },
}

// ---------- haptics ----------

let hapticSwitch: HTMLLabelElement | null = null
/**
 * iPhones don't support navigator.vibrate. Safari 18+ gives a light haptic tap when a
 * switch-style checkbox is toggled, so we toggle a hidden one. Only works during a tap.
 */
function iosTap() {
  if (!hapticSwitch) {
    const label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    label.appendChild(input)
    document.body.appendChild(label)
    hapticSwitch = label
  }
  hapticSwitch.click()
}

/** Buzz on Android; a light haptic tap on iPhone (iOS 18+, only right after a tap). */
export function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern)
    else iosTap()
  } catch {
    /* unsupported */
  }
}

// ---------- music ----------
// Two original loops, composed here as note patterns and played with the same synth.
// 16 steps per bar (16th notes). Everything is scheduled slightly ahead for steady timing.

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12)

function kick(t: number) {
  tone(150, t, 0.18, { type: 'sine', vol: 0.9, glideTo: 45, out: musicBus! })
}
function snare(t: number) {
  noise(t, 0.12, 0.35, 1800, 'bandpass', musicBus!)
  tone(190, t, 0.07, { type: 'triangle', vol: 0.2, out: musicBus! })
}
function hat(t: number, open = false) {
  noise(t, open ? 0.12 : 0.035, open ? 0.12 : 0.1, 7000, 'highpass', musicBus!)
}
/** madal-style hand drum: low "dhin" and high "ta" */
function madal(t: number, high: boolean) {
  tone(high ? 330 : 120, t, high ? 0.09 : 0.22, { type: 'sine', vol: high ? 0.35 : 0.6, glideTo: high ? 260 : 80, out: musicBus! })
}
function bass(n: number, t: number, len: number) {
  tone(midi(n), t, len, { type: 'triangle', vol: 0.55, out: musicBus! })
}
function pluck(n: number, t: number, len = 0.18, vol = 0.22) {
  tone(midi(n), t, len, { type: 'square', vol: vol * 0.5, out: musicBus! })
  tone(midi(n + 12), t, len * 0.7, { type: 'triangle', vol: vol * 0.4, out: musicBus! })
}
function pad(notes: number[], t: number, len: number) {
  notes.forEach((n) => tone(midi(n), t, len, { type: 'sine', vol: 0.09, out: musicBus! }))
}

type Song = { bpm: number; bars: number; play: (bar: number, step: number, t: number, stepLen: number) => void }

// Lobby: bright and bouncy, D major pentatonic, I–vi–IV–V with a madal groove.
const LOBBY_CHORDS = [
  { root: 38, triad: [62, 66, 69] }, // D
  { root: 35, triad: [59, 62, 66] }, // Bm
  { root: 31, triad: [59, 62, 67] }, // G
  { root: 33, triad: [61, 64, 69] }, // A
]
// melody per bar: [step, midi note, length in steps]
const LOBBY_MELODY: [number, number, number][][] = [
  [[0, 74, 2], [2, 76, 2], [4, 78, 3], [8, 81, 2], [10, 78, 2], [12, 76, 4]],
  [[0, 74, 2], [3, 71, 1], [4, 74, 2], [6, 76, 2], [8, 78, 6], [14, 76, 2]],
  [[0, 71, 2], [2, 74, 2], [4, 76, 2], [6, 78, 2], [8, 79, 3], [12, 78, 2], [14, 76, 2]],
  [[0, 76, 3], [4, 73, 2], [6, 76, 2], [8, 81, 4], [12, 78, 2], [14, 76, 2]],
]
const lobby: Song = {
  bpm: 118,
  bars: 8,
  play(bar, step, t, L) {
    const ch = LOBBY_CHORDS[bar % 4]
    if (step === 0 || step === 8) kick(t)
    if (step === 10 && bar % 4 === 3) kick(t)
    if (step === 4 || step === 12) snare(t)
    if (step % 2 === 0) hat(t, step === 14)
    if ([3, 7, 11, 15].includes(step)) madal(t, true)
    if (step === 6 || step === 14) madal(t, false)
    if ([0, 3, 6, 8, 11, 14].includes(step)) bass(step === 6 || step === 14 ? ch.root + 12 : ch.root, t, L * 1.6)
    if ([2, 6, 10, 14].includes(step)) ch.triad.forEach((n) => pluck(n, t, L * 1.2, 0.1))
    // melody plays on bars 5–8 so the loop builds
    if (bar >= 4) for (const [s0, n, len] of LOBBY_MELODY[bar % 4]) if (s0 === step) pluck(n, t, L * len * 0.95, 0.26)
  },
}

// Question: tense and driving, A minor, a pulsing 16th arpeggio over i–VI–VII–V.
const Q_CHORDS = [
  { root: 33, arp: [57, 60, 64, 69] }, // Am
  { root: 29, arp: [57, 60, 65, 69] }, // F
  { root: 31, arp: [59, 62, 67, 71] }, // G
  { root: 28, arp: [56, 59, 64, 68] }, // E
]
const question: Song = {
  bpm: 132,
  bars: 4,
  play(bar, step, t, L) {
    const ch = Q_CHORDS[bar % 4]
    if (step % 4 === 0) kick(t)
    if (step === 4 || step === 12) snare(t)
    hat(t, step % 4 === 2)
    if (step % 2 === 0) bass(ch.root + (step % 4 === 2 ? 12 : 0), t, L * 1.5)
    pluck(ch.arp[step % 4] + (step >= 8 ? 12 : 0), t, L * 0.9, 0.12)
    if (step === 0) pad(ch.arp.slice(0, 3), t, L * 16)
    if (step === 7 || step === 15) madal(t, true)
  },
}

// Podium: a bright victory groove in C major, I–IV–V–I with a celebratory hook.
const P_CHORDS = [
  { root: 36, triad: [64, 67, 72] }, // C
  { root: 41, triad: [65, 69, 72] }, // F
  { root: 43, triad: [67, 71, 74] }, // G
  { root: 36, triad: [64, 67, 72] }, // C
]
const P_HOOK: [number, number, number][][] = [
  [[0, 79, 2], [2, 79, 1], [3, 81, 1], [4, 79, 2], [6, 76, 2], [8, 72, 4], [12, 76, 2], [14, 79, 2]],
  [[0, 81, 3], [4, 77, 2], [6, 81, 2], [8, 84, 6], [14, 81, 2]],
  [[0, 79, 2], [2, 83, 2], [4, 86, 3], [8, 83, 2], [10, 79, 2], [12, 74, 4]],
  [[0, 84, 6], [8, 79, 2], [10, 76, 2], [12, 72, 4]],
]
const podium: Song = {
  bpm: 124,
  bars: 4,
  play(bar, step, t, L) {
    const ch = P_CHORDS[bar % 4]
    if (step % 4 === 0) kick(t)
    if (step === 4 || step === 12) snare(t)
    if (step % 2 === 1) hat(t, step === 15)
    if ([0, 3, 6, 8, 10, 12, 14].includes(step)) bass(step === 6 || step === 14 ? ch.root + 12 : ch.root, t, L * 1.5)
    if ([2, 6, 10, 14].includes(step)) ch.triad.forEach((n) => pluck(n, t, L * 1.1, 0.09))
    if (step === 0) pad(ch.triad, t, L * 16)
    for (const [s0, n, len] of P_HOOK[bar % 4]) if (s0 === step) pluck(n, t, L * len * 0.95, 0.24)
  },
}

const SONGS = { lobby, question, podium }
export type MusicName = keyof typeof SONGS

let playing: { name: MusicName; timer: number; next: number; i: number } | null = null

/** Starts a looping background track (or stops music with null). Safe to call repeatedly. */
export function playMusic(name: MusicName | null) {
  if (playing?.name === name) return
  if (playing) {
    clearInterval(playing.timer)
    playing = null
  }
  if (!name) return
  const c = audio()
  if (!c) return
  const song = SONGS[name]
  const L = 60 / song.bpm / 4
  const state = { name, timer: 0, next: c.currentTime + 0.1, i: 0 }
  state.timer = window.setInterval(() => {
    if (!ctx || ctx.state !== 'running') {
      if (ctx) state.next = ctx.currentTime + 0.1
      return
    }
    while (state.next < ctx.currentTime + 0.15) {
      const step = state.i % 16
      const bar = Math.floor(state.i / 16) % song.bars
      song.play(bar, step, state.next - ctx.currentTime, L)
      state.next += L
      state.i++
    }
  }, 30)
  playing = state
}
