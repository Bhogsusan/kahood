// Plays pieces of YouTube videos through YouTube's own embedded player.
// Nothing is downloaded or copied into Kahood; the video always streams from YouTube.

export type YTPlayer = {
  cueVideoById(o: { videoId: string; startSeconds?: number }): void
  loadVideoById(o: { videoId: string; startSeconds?: number }): void
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  mute(): void
  unMute(): void
  getCurrentTime(): number
  getPlayerState(): number
  getVideoData(): { video_id?: string }
  destroy(): void
}

type YTNamespace = {
  Player: new (
    el: HTMLElement,
    o: {
      videoId: string
      width: string
      height: string
      playerVars: Record<string, number>
      events: Record<string, () => void>
    },
  ) => YTPlayer
}

/** Player states, from the YouTube IFrame API. */
export const YT_ENDED = 0
export const YT_PLAYING = 1
export const YT_PAUSED = 2
export const YT_BUFFERING = 3
export const YT_CUED = 5

let api: Promise<YTNamespace> | null = null

/** Loads YouTube's player script the first time a clip is needed. */
export function loadYouTube(): Promise<YTNamespace> {
  const w = window as unknown as { YT?: YTNamespace; onYouTubeIframeAPIReady?: () => void }
  if (w.YT?.Player) return Promise.resolve(w.YT)
  api ??= new Promise<YTNamespace>((resolve, reject) => {
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!)
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.onerror = () => {
      api = null // allow another try, e.g. once the Wi-Fi is back
      s.remove()
      reject(new Error('YouTube could not be reached'))
    }
    document.head.appendChild(s)
  })
  return api
}

/** Reads the video id, and the start time if there is one, from any kind of YouTube link. */
export function parseYouTube(link: string): { id: string; start: number } | null {
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return null
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  let id: string | null | undefined
  if (host === 'youtu.be') id = parts[0]
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
    id = ['embed', 'shorts', 'live'].includes(parts[0]) ? parts[1] : url.searchParams.get('v')
  if (!id || !/^[\w-]{11}$/.test(id)) return null
  // t=83, t=83s or t=1m23s
  const t = url.searchParams.get('t') ?? url.searchParams.get('start') ?? ''
  const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/)
  return { id, start: m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0 }
}

/** "1:23.5" or "83.5" → 83.5 seconds; null if it isn't a time. */
export function toSeconds(text: string): number | null {
  if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(text.trim())) return null
  return text.trim().split(':').reduce((sum, part) => sum * 60 + Number(part), 0)
}

/** 83.5 → "1:23.5" */
export function formatTime(seconds: number): string {
  const tenths = Math.round(seconds * 10)
  const s = (tenths % 600) / 10
  return `${Math.floor(tenths / 600)}:${s < 10 ? '0' : ''}${s}`
}
