import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion'
import { spring, springSoft, springPop } from '../lib/motion'

// ---------------------------------------------------------------- Ícones
const P = {
  arrow: 'M5 12h14M13 6l6 6-6 6',
  upload: 'M12 16V4M6 10l6-6 6 6M4 20h16',
  home: 'M4 11 12 4l8 7v9H4z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5',
  chat: 'M4 5h16v11H9l-5 4z',
  crown: 'M4 18h16M5 15 3 7l5 3 4-6 4 6 5-3-2 8z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 7h16M4 12h16M4 17h10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 12.5 10 17 19 7',
  plus: 'M12 5v14M5 12h14',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4.2-.9M9.9 9.9a3 3 0 0 0 4.2 4.2',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  download: 'M12 4v12M6 10l6 6 6-6M4 20h16',
  send: 'M4 12 20 4l-6 16-3-7z',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  undo: 'M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
  key: 'M14 10a4 4 0 1 0-3.5 4L5 19.5V21h3v-2h2v-2h2l1.5-1.5',
  chevron: 'M9 6l6 6-6 6',
  keyboard: 'M3 7h18v10H3zM7 11h.01M11 11h.01M15 11h.01M8 14h8',
  layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
  shield: 'M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  grid: 'M4 4h16v16H4zM4 10h16M4 15h16M10 4v16',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
}
export function Icon({ name, size = 18, stroke = 1.8, className = '', ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className} {...rest}>
      <path d={P[name] || P.sparkle} />
    </svg>
  )
}

export function Logo({ size = 28, withText = true }) {
  const gid = "lg" + useId().replace(/:/g, "")
  return (
    <span className="inline-flex items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <defs>
          <radialGradient id={gid} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="var(--brand-200)" />
            <stop offset=".55" stopColor="var(--brand-400)" />
            <stop offset="1" stopColor="var(--brand-700)" />
          </radialGradient>
        </defs>
        <rect width="32" height="32" rx="10" fill={`url(#${gid})`} />
        <path d="M9.5 23 16 8.5 22.5 23M12.2 17.5h7.6" stroke="#1a140b" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {withText && <span className="font-display font-extrabold tracking-[0.18em] text-[15px] text-ink">AURUM</span>}
    </span>
  )
}

// ---------------------------------------------------------------- Botão
export function Button({ variant = 'secondary', size, arrow, icon, children, className = '', loading, ...rest }) {
  return (
    <button className={`btn btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`} aria-busy={loading || undefined} disabled={rest.disabled || loading} {...rest}>
      {loading ? <Spinner /> : icon && <Icon name={icon} size={16} />}
      <span>{children}</span>
      {arrow && <span className="arrow" aria-hidden="true">›</span>}
    </button>
  )
}
function Spinner() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" className="animate-spin" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" fill="none" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function IconButton({ icon, label, className = '', size, ...rest }) {
  return (
    <button className={`btn btn-icon ${size === 'sm' ? 'sm' : ''} ${className}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size === 'sm' ? 16 : 18} />
    </button>
  )
}

// ---------------------------------------------------------------- Campo
export function Field({ label, error, hint, right, id, as = 'input', children, ...rest }) {
  const auto = useId()
  const fid = id || auto
  const Comp = as
  return (
    <div>
      {label && <label htmlFor={fid} className="label">{label}</label>}
      <div className="relative">
        <Comp id={fid} className={`field ${right ? 'pr-14' : ''}`} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? fid + '-e' : hint ? fid + '-h' : undefined} {...rest}>
          {children}
        </Comp>
        {right && <div className="absolute right-1 top-1/2 -translate-y-1/2">{right}</div>}
      </div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p id={fid + '-e'} role="alert" className="field-error" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      {!error && hint && <p id={fid + '-h'} className="field-hint">{hint}</p>}
    </div>
  )
}

// ---------------------------------------------------------------- Contagem animada
export function CountUp({ value, format = (v) => Math.round(v).toLocaleString('pt-BR'), duration = 1.1, className = '' }) {
  const ref = useRef(null)
  const prev = useRef(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ctl = animate(prev.current, value, {
      duration,
      ease: [0.33, 1, 0.68, 1],
      onUpdate: (v) => { el.textContent = format(v) },
    })
    prev.current = value
    return () => ctl.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return <span ref={ref} className={`tab-nums ${className}`}>{format(prev.current)}</span>
}

// ---------------------------------------------------------------- Segmentado (seletor com mola)
export function Segmented({ options, value, onChange, label, size }) {
  const id = useId()
  const refs = useRef([])
  const onKey = (e, i) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length
    onChange(options[n].id)
    refs.current[n]?.focus()
  }
  return (
    <div role="radiogroup" aria-label={label} className="relative inline-flex p-1 rounded-full bg-surface-2 border border-line">
      {options.map((o, i) => {
        const active = o.id === value
        return (
          <button
            key={o.id}
            ref={(el) => (refs.current[i] = el)}
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => onKey(e, i)}
            onClick={() => onChange(o.id)}
            className={`relative z-10 ${size === 'sm' ? 'h-9 px-3 text-[13px]' : 'h-10 px-4 text-sm'} min-w-[44px] rounded-full font-semibold transition-colors duration-200 ${active ? 'text-[#1a140b]' : 'text-muted hover:text-ink'}`}
          >
            {active && <motion.span layoutId={'seg-' + id} transition={springPop} className="absolute inset-0 -z-10 rounded-full bg-brand-100 shadow-[0_6px_16px_-6px_rgba(0,0,0,.5)]" />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- Switch
export function Switch({ checked, onChange, label, disabled }) {
  return (
    <button role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)} className={`relative h-7 w-12 rounded-full border transition-colors duration-200 disabled:opacity-45 ${checked ? 'bg-brand-400 border-brand-300' : 'bg-surface-2 border-line'}`}>
      <span className="absolute top-[3px] left-[3px] h-5 w-5 rounded-full bg-brand-50 shadow" style={{ transform: `translateX(${checked ? 20 : 0}px)`, transition: 'transform 420ms cubic-bezier(.3,1.6,.5,1)' }} />
    </button>
  )
}

// ---------------------------------------------------------------- Modal
export function Modal({ open, onClose, title, kicker, children, width = 520, dismissable = true }) {
  const ref = useRef(null)
  const lastFocus = useRef(null)
  useEffect(() => {
    if (!open) return
    lastFocus.current = document.activeElement
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissable) { e.stopPropagation(); onClose?.() }
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex]:not([tabindex="-1"])')
        if (!f.length) return
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', onKey, true)
    const t = setTimeout(() => ref.current?.querySelector('[data-autofocus], input, button')?.focus(), 60)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      clearTimeout(t)
      document.removeEventListener('keydown', onKey, true)
      document.body.style.overflow = prevOverflow
      lastFocus.current?.focus?.()
    }
  }, [open, dismissable, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
          <div className="absolute inset-0 bg-[rgba(8,6,4,.66)] backdrop-blur-[6px]" onClick={() => dismissable && onClose?.()} />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="relative w-full rounded-hero border border-line bg-[#17130e] p-6 sm:p-8 shadow-[var(--shadow-modal)] max-h-[90vh] overflow-auto"
            style={{ maxWidth: width }}
            initial={{ y: 40, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1, transition: springSoft }}
            exit={{ y: 20, scale: 0.97, opacity: 0, transition: { duration: 0.2 } }}
          >
            {dismissable && <IconButton icon="close" label="Fechar" size="sm" className="absolute right-4 top-4" onClick={onClose} />}
            {kicker && <p className="kicker mb-3">{kicker}</p>}
            {title && <h2 className="t-card text-[22px] pr-10 mb-3">{title}</h2>}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function ConfirmModal({ open, onClose, onConfirm, title, body, confirmLabel = 'Confirmar', danger = true, requireText }) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setTyped(''); setBusy(false) } }, [open])
  const ok = !requireText || typed.trim().toLowerCase() === requireText.toLowerCase()
  const run = async () => {
    if (!ok || busy) return
    setBusy(true)
    const safety = setTimeout(() => setBusy(false), 8000)
    try { await onConfirm() } finally { clearTimeout(safety); setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={title} kicker={danger ? 'Confirmação' : undefined} width={460}>
      <div className="t-sec text-[15px] text-[var(--text-body)] mb-6">{body}</div>
      {requireText && (
        <div className="mb-6">
          <Field label={`Digite “${requireText}” para confirmar`} value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run()} autoComplete="off" />
        </div>
      )}
      <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={run} disabled={!ok} loading={busy} data-autofocus={!requireText || undefined}>{confirmLabel}</Button>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- Toast
const ToastCtx = (globalThis.__aurumToastCtx ||= createContext(null))
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const timers = useRef(new Map())
  const dismiss = useCallback((id) => {
    setItems((l) => l.filter((t) => t.id !== id))
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
  }, [])
  const push = useCallback((msg, opts = {}) => {
    const id = Math.random().toString(36).slice(2)
    const t = { id, msg, tone: opts.tone || 'default', action: opts.action }
    setItems((l) => [...l.slice(-2), t])
    timers.current.set(id, setTimeout(() => dismiss(id), opts.duration || (opts.action ? 5500 : 2600)))
    return id
  }, [dismiss])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 w-[calc(100%-32px)] max-w-[520px] pointer-events-none" aria-live="polite" role="status">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ y: 40, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1, transition: spring }}
              exit={{ y: 20, opacity: 0, transition: { duration: 0.22 } }}
              className="pointer-events-auto flex items-center gap-3 rounded-full pl-5 pr-2 min-h-[48px] bg-brand-50 text-[#1a140b] shadow-[var(--shadow-float)] max-w-full"
            >
              <span className="dot" style={{ background: t.tone === 'danger' ? '#c2574b' : t.tone === 'success' ? '#3f8f5f' : 'var(--brand-600)' }} />
              <span className="text-sm font-medium py-3 leading-snug">{t.msg}</span>
              {t.action ? (
                <button className="ml-auto h-9 px-4 rounded-full bg-[#1a140b] text-brand-50 text-[13px] font-semibold hover:bg-black/80 shrink-0" onClick={() => { t.action.onClick(); dismiss(t.id) }}>{t.action.label}</button>
              ) : (
                <button aria-label="Fechar aviso" className="ml-auto h-9 w-9 grid place-items-center rounded-full hover:bg-black/10 shrink-0" onClick={() => dismiss(t.id)}><Icon name="close" size={14} /></button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  )
}

// ---------------------------------------------------------------- "Salvo ✓"
export function SavedIndicator({ tick }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!tick) return
    setShow(true)
    const t = setTimeout(() => setShow(false), 1600)
    return () => clearTimeout(t)
  }, [tick])
  return (
    <AnimatePresence>
      {show && (
        <motion.span className="inline-flex items-center gap-1.5 text-[13px] text-success" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          Salvo <Icon name="check" size={14} />
        </motion.span>
      )}
    </AnimatePresence>
  )
}

// ---------------------------------------------------------------- Estado vazio
export function EmptyState({ art, title, body, children }) {
  return (
    <div className="flex flex-col items-center text-center px-6 py-16 sm:py-20">
      <div className="mb-8">{art}</div>
      <h3 className="t-card text-[22px] mb-3">{title}</h3>
      <p className="t-sec max-w-[44ch] mb-8">{body}</p>
      <div className="flex flex-wrap gap-3 justify-center">{children}</div>
    </div>
  )
}

export function Skeleton({ className = '', style }) {
  return <div className={`skeleton ${className}`} style={style} aria-hidden="true" />
}

// Revela ao entrar na tela (uma vez)
export function Reveal({ children, delay = 0, y = 32, className = '', as = 'div' }) {
  const M = motion[as]
  return (
    <M className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay }}>
      {children}
    </M>
  )
}

// Título em duas linhas que sobem da máscara
export function MaskTitle({ lines, className = 't-hero', as = 'h1', delay = 0, animateOnView = false }) {
  const H = as
  const props = animateOnView ? { whileInView: 'show', viewport: { once: true, margin: '-40px' } } : { animate: 'show' }
  return (
    <H className={className}>
      {lines.map((l, i) => (
        <span key={i} className="mask">
          <motion.span
            className={`block ${i === lines.length - 1 && lines.length > 1 ? 'dim' : ''}`}
            initial="hidden"
            {...props}
            variants={{ hidden: { y: '110%' }, show: { y: '0%', transition: { duration: 0.85, ease: [0.22, 1, 0.36, 1], delay: delay + i * 0.09 } } }}
          >
            {l}
          </motion.span>
        </span>
      ))}
    </H>
  )
}

// Trava contra cliques repetidos com timeout de segurança
export function useBusy(timeout = 10000) {
  const [busy, setBusy] = useState(false)
  const run = useCallback(async (fn) => {
    if (busy) return
    setBusy(true)
    const t = setTimeout(() => setBusy(false), timeout)
    try { return await fn() } finally { clearTimeout(t); setBusy(false) }
  }, [busy, timeout])
  return [busy, run]
}

// ---------------------------------------------------------------- Entrada automática dos blocos
// Todo painel (.panel) e todo elemento com data-reveal entra subindo 24px com fade, em
// sequência (60ms). O que já está na tela anima na hora; o resto anima quando aparece ao rolar.
// Vale também para o que chega depois (dados carregados, troca de página). Usa Web Animations
// só em transform/opacity e ignora elementos animados pelo Framer (transform/opacity inline)
// e os que estão dentro de janelas.
const REVEAL_EASE = 'cubic-bezier(.16,1,.3,1)'
const inView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight - 24 && r.width > 0 }
export function useAutoReveal(ref) {
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || typeof IntersectionObserver === 'undefined' || !root.animate) return
    const seen = new WeakSet()
    const hiddenByUs = new Set()
    const reveal = (els) => {
      els.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        .forEach((el, i) => {
          hiddenByUs.delete(el)
          el.style.opacity = ''
          const anim = el.animate(
            [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'translateY(0)' }],
            { duration: 760, delay: Math.min(i, 8) * 60, easing: REVEAL_EASE, fill: 'backwards' },
          )
          anim.onfinish = () => anim.cancel()
        })
    }
    const io = new IntersectionObserver((entries) => {
      const els = entries.filter((e) => e.isIntersecting).map((e) => e.target)
      els.forEach((el) => io.unobserve(el))
      if (els.length) reveal(els)
    }, { rootMargin: '0px 0px -24px 0px' })
    const scan = () => {
      const now = []
      root.querySelectorAll('.panel, [data-reveal]').forEach((el) => {
        if (seen.has(el)) return
        seen.add(el)
        if (el.closest('[role=dialog]') || el.style.transform || (el.style.opacity && !hiddenByUs.has(el))) return
        if (inView(el)) now.push(el)
        else { el.style.opacity = '0'; hiddenByUs.add(el); io.observe(el) }
      })
      if (now.length) reveal(now)
    }
    scan()
    // só reage quando entram elementos novos (não a cada número que muda)
    let queued = false
    const mo = new MutationObserver((recs) => {
      if (queued || !recs.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1))) return
      queued = true
      queueMicrotask(() => { queued = false; scan() })
    })
    mo.observe(root, { childList: true, subtree: true })
    // rede de segurança: nada fica invisível na tela por falha do observador
    const safety = setInterval(() => { const stuck = [...hiddenByUs].filter((el) => el.isConnected && inView(el)); if (stuck.length) { stuck.forEach((el) => io.unobserve(el)); reveal(stuck) } }, 800)
    return () => {
      mo.disconnect(); io.disconnect(); clearInterval(safety)
      hiddenByUs.forEach((el) => { el.style.opacity = '' })
    }
  }, [ref])
}
