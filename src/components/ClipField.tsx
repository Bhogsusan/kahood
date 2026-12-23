import { useState } from 'react'
import type { Clip } from '../lib/types'
import { formatTime, parseYouTube, toSeconds } from '../lib/youtube'

const FIELD = 'rounded-xl bg-white/10 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sun'

/** Quiz editor: paste a YouTube link and choose which part of the video to play. */
export default function ClipField({ clip, onChange }: { clip?: Clip; onChange: (clip: Clip | undefined) => void }) {
  const [link, setLink] = useState(clip ? `https://youtu.be/${clip.id}` : '')
  const bad = link.trim() !== '' && !parseYouTube(link)

  const change = (text: string) => {
    setLink(text)
    const found = parseYouTube(text)
    if (found) onChange({ ...found, end: found.start + 10 })
    else if (!text.trim()) onChange(undefined)
  }

  return (
    <div className="mt-3">
      <input
        value={link}
        onChange={(e) => change(e.target.value)}
        placeholder="Video clip (optional) — paste a YouTube link"
        aria-label="YouTube link"
        className={`w-full ${FIELD}`}
      />
      {bad && <p className="mt-1 text-sm font-semibold text-sun">That doesn’t look like a YouTube link.</p>}
      {clip && !bad && (
        <>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm font-semibold">
            <TimeBox key={`s${clip.id}${clip.start}`} label="Play from" value={clip.start} onSave={(start) => onChange({ ...clip, start })} />
            <TimeBox key={`e${clip.id}${clip.end}`} label="to" value={clip.end} onSave={(end) => onChange({ ...clip, end })} />
            <span className="text-snow/60">minutes:seconds</span>
          </div>
          <iframe
            src={`https://www.youtube.com/embed/${clip.id}?start=${Math.floor(clip.start)}&end=${Math.ceil(clip.end)}&rel=0`}
            title="Clip preview"
            allow="encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            className="mx-auto mt-3 aspect-video w-full max-w-md rounded-xl"
          />
        </>
      )}
    </div>
  )
}

function TimeBox({ label, value, onSave }: { label: string; value: number; onSave: (seconds: number) => void }) {
  const [text, setText] = useState(formatTime(value))
  const save = () => {
    const s = toSeconds(text)
    if (s == null) setText(formatTime(value))
    else if (s !== value) onSave(s)
  }
  return (
    <label className="flex items-center gap-2">
      {label}
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && save()}
        className={`w-24 ${FIELD}`}
      />
    </label>
  )
}
