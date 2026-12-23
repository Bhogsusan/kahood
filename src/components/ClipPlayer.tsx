import { useEffect, useRef, useState } from 'react'
import { useMuted } from '../lib/sound'
import type { Clip } from '../lib/types'
import { loadYouTube, YT_BUFFERING, YT_CUED, YT_ENDED, YT_PAUSED, YT_PLAYING, type YTPlayer } from '../lib/youtube'

// YouTube guesses the time up to 1 s ahead, so a clip only surely plays once it is past that.
const SURELY_PLAYING = 1.2

/**
 * The host screen's YouTube player. One player is kept for the whole game, so clips start
 * quickly and YouTube has fewer chances to show an ad.
 *
 * `slot` is the element to show the clip over: while there is a slot the clip plays on repeat.
 * Without one the player is hidden and paused, and loads `clip` ahead so that it can start at once.
 * `onStarted` is called when the clip is really playing in its slot, or when it can't be played.
 */
export default function ClipPlayer({ clip, slot, silent = false, onStarted }: {
  clip: Clip
  slot: HTMLElement | null
  silent?: boolean
  onStarted: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)
  const firstId = useRef(clip.id)
  const [player, setPlayer] = useState<YTPlayer | null>(null)
  const [failed, setFailed] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const muted = useMuted() || silent
  const { id, start, end } = clip
  const showing = !!slot
  const latest = useRef({ showing, onStarted })
  latest.current = { showing, onStarted }

  // Line the clip up, normally while the player is still hidden.
  useEffect(() => {
    if (!player) return
    setFailed(false)
    const running = [YT_PLAYING, YT_PAUSED, YT_BUFFERING].includes(player.getPlayerState())
    if (running && player.getVideoData().video_id === id) {
      // Moving a paused player loads the new part and stays paused; any other one would start playing.
      player.pauseVideo()
      player.seekTo(start, true)
    } else if (latest.current.showing) {
      player.loadVideoById({ videoId: id, startSeconds: start })
    } else {
      player.cueVideoById({ videoId: id, startSeconds: start })
    }
  }, [player, id, start])

  useEffect(() => {
    if (!player) return
    if (muted) player.mute()
    else player.unMute()
  }, [player, muted])

  // Play on repeat between start and end, so the part after the clip (often the answer) never shows.
  useEffect(() => {
    if (!player || !showing) return
    player.playVideo()
    const sure = start + Math.min(SURELY_PLAYING, (end - start) / 2)
    let started = false
    let idle = 0
    let retries = 3
    const t = setInterval(() => {
      const state = player.getPlayerState()
      const time = player.getCurrentTime()
      // Going by the clip's own time keeps an ad before it from counting as the clip.
      if (!started && state === YT_PLAYING && time > sure && time < end + 1) {
        started = true
        latest.current.onStarted()
      }
      idle = state === YT_PLAYING || state === YT_BUFFERING ? 0 : idle + 1
      // YouTube ignores a play request that comes while it is still cueing the video, so ask again.
      if (state === YT_CUED && idle % 5 === 0 && retries-- > 0) player.playVideo()
      // Still cued? Then the browser wants a click on the video before it may play with sound. One
      // click is enough for the whole game, as the player is never replaced. Any other state is
      // mostly a slow connection or computer.
      setBlocked(idle > (state === YT_CUED ? 20 : 120))
      // Keep `true` here: with `false` the picture can run on past the end of the clip.
      if (state === YT_ENDED || (state === YT_PLAYING && time >= end)) player.seekTo(start, true)
    }, 100)
    return () => {
      clearInterval(t)
      setBlocked(false)
      player.pauseVideo()
    }
  }, [player, showing, id, start, end])

  // Nobody should wait for a clip that can't be played.
  useEffect(() => {
    if (failed && showing) latest.current.onStarted()
  }, [failed, showing])

  // Keep the player exactly on top of its slot. Moving an iframe in the page would reload it.
  useEffect(() => {
    if (!slot) return
    const place = () => {
      const r = slot.getBoundingClientRect()
      Object.assign(box.current!.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
    }
    place()
    const t = setInterval(place, 100)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      clearInterval(t)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [slot])

  // Create the player once. YouTube swaps the element it is given for an iframe, so React must
  // not own that element. Keep this effect last: when the screen closes, clean-ups run in order,
  // and the ones above still talk to the player that this one destroys.
  useEffect(() => {
    const parent = holder.current!
    const el = parent.appendChild(document.createElement('div'))
    let gone = false
    let p: YTPlayer | null = null
    loadYouTube()
      .then((YT) => {
        if (gone) return
        p = new YT.Player(el, {
          videoId: firstId.current,
          width: '100%',
          height: '100%',
          playerVars: { controls: 0, playsinline: 1, rel: 0, disablekb: 1, iv_load_policy: 3 },
          events: {
            onReady: () => !gone && setPlayer(p),
            onError: () => !gone && setFailed(true),
          },
        })
      })
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
      p?.destroy()
      parent.replaceChildren()
      setPlayer(null)
    }
  }, [])

  return (
    <div
      ref={box}
      aria-hidden={!showing}
      className={`fixed z-10 h-[360px] w-[640px] ${showing ? '' : 'pointer-events-none invisible left-0 top-0'}`}
    >
      <div ref={holder} className={`h-full w-full overflow-hidden rounded-2xl bg-black ${failed ? 'hidden' : ''}`} />
      {failed && (
        <div className="grid h-full place-items-center rounded-2xl bg-night-soft p-4 text-center font-bold">
          This clip won’t play right now. Press Skip to move on.
        </div>
      )}
      {blocked && !failed && (
        <p className="text-center text-lg font-bold text-sun">▲ Click the video once to start it</p>
      )}
    </div>
  )
}
