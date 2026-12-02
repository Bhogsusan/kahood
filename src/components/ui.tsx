import type { ButtonHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'
import Logo from './Logo'

type Variant = 'primary' | 'sun' | 'ghost' | 'danger'
const variants: Record<Variant, string> = {
  primary: 'bg-crimson text-white hover:bg-crimson-dark shadow-[0_4px_0_var(--color-crimson-dark)]',
  sun: 'bg-sun text-night hover:brightness-105 shadow-[0_4px_0_#B8740A]',
  ghost: 'bg-white/10 text-snow hover:bg-white/20',
  danger: 'bg-transparent text-red-300 hover:bg-red-500/15',
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 font-bold transition active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function TopBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex items-center gap-3 bg-crimson px-4 py-2 shadow-lg">
      <Link to="/" className="text-white" aria-label="Kahood home">
        <Logo className="h-9 w-auto" />
      </Link>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2">{children}</div>
    </header>
  )
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <div className="w-full max-w-sm animate-[kh-pop_0.25s_ease-out] rounded-2xl bg-white p-5 text-night shadow-2xl">
        <div className="mb-3 flex items-center">
          <h2 className="flex-1 text-xl font-extrabold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="px-2 text-2xl text-night/50 hover:text-night">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}
