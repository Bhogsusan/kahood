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
 * `slot` is the element to show the player over; without one it is hidden.
 * `due` says that the clip should play, on repeat, as soon as it has a slot. Until then it is
 * paused and loaded ahead, so that it can start at once.
 * `onStarted` is called when the clip is really playing in its slot, or when it can't be played.
 * `ad` and `onAd` hold whether YouTube is showing an ad. Loading ahead can bring one too, so the
 * screen should then offer a slot.
 */
export default function ClipPlayer({ clip, slot, due, silent = false, ad, onAd, onStarted }: {
  clip: Clip
  slot: HTMLElement | null
  due: boolean
  silent?: boolean
  ad: boolean
  onAd: (on: boolean) => void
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
  const playing = due && showing
  const latest = useRef({ playing, ad, onAd, onStarted })
  latest.current = { playing, ad, onAd, onStarted }
  const loading = useRef('') // the video that was asked to load and play

  // Line the clip up, normally before it is due.
  useEffect(() => {
    if (!player) return
    setFailed(false)
    const running = [YT_PLAYING, YT_PAUSED, YT_BUFFERING].includes(player.getPlayerState())
    if (running && player.getVideoData().video_id === id) {
      // Moving a paused player loads the new part and stays paused; any other one would start playing.
      player.pauseVideo()
      player.seekTo(start, true)
    } else if (latest.current.playing) {
      // Loading the same video again could bring another ad. The loop below moves it to the right place.
      if (loading.current !== id) player.loadVideoById({ videoId: id, startSeconds: start })
      loading.current = id
    } else {
      player.cueVideoById({ videoId: id, startSeconds: start })
      loading.current = ''
    }
  }, [player, id, start])

  useEffect(() => {
    if (!player) return
    if (muted) player.mute()
    else player.unMute()
  }, [player, muted])

  // Watch for ads. While one runs, YouTube reports the video's own state, such as paused, but the
  // time of the ad. So it's an ad when the time runs on and the video doesn't.
  useEffect(() => {
    if (!player) return
    let last = player.getCurrentTime()
    let steps = 0
    let steppedAt = 0
    const t = setInterval(() => {
      const state = player.getPlayerState()
      const time = player.getCurrentTime()
      const now = performance.now()
      const video = state === YT_PLAYING || state === YT_BUFFERING
      if (video || now - steppedAt > 2500) steps = 0
      // Pausing and lining up a clip can make a step or two as well.
      if (!video && time > last && time < last + 2) {
        steps++
        steppedAt = now
      }
      last = time
      latest.current.onAd(steps > 2)
      // After an ad the video starts by itself, but nobody should see or hear the clip before it is due.
      if (state === YT_PLAYING && !latest.current.playing) player.pauseVideo()
    }, 100)
    return () => {
      clearInterval(t)
      latest.current.onAd(false)
    }
  }, [player])

  // An ad that comes while loading ahead runs only where people can see it. Unless the screen
  // offers a slot right away, it waits for the next clip.
  useEffect(() => {
    if (!player || !ad || playing) return
    if (showing) {
      player.playVideo()
      return
    }
    const t = setTimeout(() => player.pauseVideo(), 300)
    return () => clearTimeout(t)
  }, [player, ad, playing, showing])

  // Play on repeat between start and end, so the part after the clip (often the answer) never shows.
  useEffect(() => {
    if (!player || !playing) return
    player.playVideo()
    const sure = start + Math.min(SURELY_PLAYING, (end - start) / 2)
    let started = false
    let idle = 0
    let retries = 3
    let fixes = 3
    const t = setInterval(() => {
      const state = player.getPlayerState()
      const time = player.getCurrentTime()
      // Going by the clip's own time keeps an ad before it from counting as the clip.
      if (!started && state === YT_PLAYING && time > sure && time < end + 1) {
        started = true
        latest.current.onStarted()
      }
      idle = latest.current.ad || state === YT_PLAYING || state === YT_BUFFERING ? 0 : idle + 1
      // YouTube ignores a play request that comes while it is still cueing the video, so ask again.
      if (state === YT_CUED && idle % 5 === 0 && retries-- > 0) player.playVideo()
      // Still cued? Then the browser wants a click on the video before it may play with sound. One
      // click is enough for the whole game, as the player is never replaced. Any other state is
      // mostly a slow connection or computer.
      setBlocked(idle > (state === YT_CUED ? 20 : 120))
      // After an ad the video can start somewhere else than at this clip.
      const early = state === YT_PLAYING && time < start - 1 && fixes-- > 0
      // Keep `true` here: with `false` the picture can run on past the end of the clip.
      if (early || state === YT_ENDED || (state === YT_PLAYING && time >= end)) player.seekTo(start, true)
    }, 100)
    return () => {
      clearInterval(t)
      setBlocked(false)
      if (!latest.current.playing) player.pauseVideo()
    }
  }, [player, playing, id, start, end])

  // Nobody should wait for a clip that can't be played.
  useEffect(() => {
    if (failed && playing) latest.current.onStarted()
  }, [failed, playing])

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
      {(ad || blocked) && !failed && (
        <p className="text-center text-lg font-bold text-sun">
          {ad ? 'YouTube ad: press Skip when you can' : '▲ Click the video once to start it'}
        </p>
      )}
    </div>
  )
}
