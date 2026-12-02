import type { Quiz } from '../types'
import { ranking } from './scoring'
import type { Game } from './types'

const cell = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** One row per player: rank, name, score, correct count, then what they answered for each question. */
export function resultsCsv(game: Game, quiz: Quiz): string {
  const asked = quiz.questions.slice(0, (game.current?.index ?? -1) + 1)
  const header = ['Rank', 'Name', 'Score', 'Correct', ...asked.map((q, i) => `Q${i + 1}: ${q.text}`)]
  const rows = ranking(game).map((p) => {
    let correct = 0
    const answers = asked.map((q, i) => {
      const a = game.answers?.[i]?.[p.id]
      if (!a) return '—'
      const ok = game.results?.[i]?.correct?.includes(a.choice) ?? q.correct.includes(a.choice)
      if (ok) correct++
      return `${ok ? '✓' : '✗'} ${q.answers[a.choice] ?? ''}`
    })
    return [p.rank, p.name, p.score, `${correct}/${asked.length}`, ...answers]
  })
  // BOM so Excel opens Devanagari/emoji correctly
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\n')
}
