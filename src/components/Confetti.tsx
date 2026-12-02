import { useEffect, useRef } from 'react'

const COLORS = ['#E11D2A', '#F7A21B', '#FFFFFF', '#0E8C8C', '#2E3A87']

/** Full-screen confetti burst drawn on a canvas. Respects reduced-motion. */
export default function Confetti({ seconds = 5 }: { seconds?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const dpr = window.devicePixelRatio || 1
    const resize = () => {
      canvas.width = innerWidth * dpr
      canvas.height = innerHeight * dpr
    }
    resize()
    addEventListener('resize', resize)
    const parts = Array.from({ length: 160 }, () => ({
      x: Math.random() * innerWidth,
      y: -20 - Math.random() * innerHeight * 0.6,
      vx: (Math.random() - 0.5) * 2.5,
      vy: 2 + Math.random() * 3,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 10,
      c: COLORS[Math.floor(Math.random() * COLORS.length)],
    }))
    const end = performance.now() + seconds * 1000
    let raf = 0
    const frame = (now: number) => {
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, innerWidth, innerHeight)
      const fading = now > end
      let alive = 0
      for (const p of parts) {
        p.x += p.vx
        p.y += p.vy
        p.r += p.vr
        p.vx += Math.sin(now / 400 + p.h) * 0.02
        if (p.y > innerHeight + 20) {
          if (fading) continue
          p.y = -20
          p.x = Math.random() * innerWidth
        }
        alive++
        g.save()
        g.translate(p.x, p.y)
        g.rotate(p.r)
        g.fillStyle = p.c
        g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(now / 200 + p.w)))
        g.restore()
      }
      if (alive) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', resize)
    }
  }, [seconds])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-50 h-full w-full" aria-hidden />
}
