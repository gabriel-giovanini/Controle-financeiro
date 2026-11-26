import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { money, money0, moneyCompact, monthLabel, pct } from '../lib/format'
import { CountUp } from './ui'

// ---------------------------------------------------------------- Rosca por categoria
// onSelect(categoria): clicar numa fatia ou na legenda leva aos lançamentos daquela categoria
export function Donut({ data, size = 240, thickness = 22, onSelect }) {
  const [hover, setHover] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const r = (size - thickness) / 2
  const C = 2 * Math.PI * r
  const total = data.reduce((a, d) => a + d.value, 0)
  const gap = data.length > 1 ? 4 : 0
  let acc = 0
  const segs = data.map((d) => {
    const len = Math.max(0, (d.value / total) * C - gap)
    const s = { ...d, len, offset: acc }
    acc += (d.value / total) * C
    return s
  })
  const active = hover != null ? data[hover] : null
  return (
    <div className="flex flex-col md:flex-row xl:flex-col 2xl:flex-row items-center gap-8">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" role="img" aria-label="Gastos por categoria">
          <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,248,236,.05)" strokeWidth={thickness} fill="none" />
          {segs.map((s, i) => (
            <motion.circle
              key={s.id}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={hover === i ? thickness + 6 : thickness}
              strokeLinecap="butt"
              strokeDashoffset={-s.offset}
              initial={{ strokeDasharray: `0 ${C}` }}
              animate={{ strokeDasharray: `${s.len} ${C}`, opacity: hover == null || hover === i ? 1 : 0.35 }}
              transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.1 + i * 0.05 }}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(s)}
              style={{ cursor: onSelect ? 'pointer' : 'default', transition: 'stroke-width 200ms' }}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-8">
          <AnimatePresence mode="wait">
            <motion.div key={active?.id || 'total'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <p className="kicker !text-[10px] !text-subtle mb-2 truncate max-w-[140px]">{active ? active.name : 'Total de saídas'}</p>
              <p className="num font-extrabold text-[22px] text-ink">{money0(active ? active.value : total)}</p>
              {active && <p className="t-sec !text-[13px] mt-1">{pct(active.share, 1)}</p>}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <ul className="w-full grid gap-1">
        {data.slice(0, showAll ? data.length : 7).map((d, i) => (
          <li key={d.id}>
            <button
              className={`w-full flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-left transition-colors ${hover === i ? 'bg-surface-2' : 'hover:bg-surface'}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect?.(d)}
              aria-label={onSelect ? `Ver lançamentos de ${d.name}: ${money0(d.value)}, ${pct(d.share)}` : undefined}
            >
              <span className="dot" style={{ background: d.color }} />
              <span className="text-sm text-[var(--text-body)] flex-1 truncate">{d.name}</span>
              <span className="num text-sm font-semibold text-ink">{money0(d.value)}</span>
              <span className="num text-[12px] text-subtle w-12 text-right">{pct(d.share)}</span>
              {onSelect && <span className="text-subtle text-[13px] -mr-1" aria-hidden="true">›</span>}
            </button>
          </li>
        ))}
        {data.length > 7 && (
          <li>
            <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}
              className="w-full flex items-center gap-3 rounded-xl px-3 min-h-[44px] text-left text-[13px] text-muted hover:text-ink hover:bg-surface transition-colors">
              {showAll ? 'Mostrar menos' : `Ver mais ${data.length - 7} ${data.length - 7 === 1 ? 'categoria' : 'categorias'}`}
            </button>
          </li>
        )}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------- Fluxo mensal
// onSelect(mês): clicar numa coluna abre aquele mês na página Mês a mês
export function FlowBars({ months, height = 220, onSelect }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...months.map((m) => Math.max(m.income, m.expense)))
  const active = hover != null ? months[hover] : months[months.length - 1]
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <p className="kicker !text-subtle mb-2">{active ? monthLabel(active.month, true) : ''}</p>
          <p className="num text-[28px] font-extrabold text-ink leading-none">
            <CountUp value={active ? active.income - active.expense : 0} format={(v) => (v >= 0 ? '+ ' : '− ') + money0(Math.abs(v))} duration={0.6} />
          </p>
        </div>
        <div className="flex gap-5 text-[13px] text-muted">
          <span className="inline-flex items-center gap-2"><span className="dot" style={{ background: 'var(--brand-300)' }} />Entradas {active && <b className="num text-ink font-semibold">{money0(active.income)}</b>}</span>
          <span className="inline-flex items-center gap-2"><span className="dot" style={{ background: 'rgba(251,247,238,.28)' }} />Saídas {active && <b className="num text-ink font-semibold">{money0(active.expense)}</b>}</span>
        </div>
      </div>
      <div className="relative" style={{ height }}>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <div key={g} className="absolute left-0 right-0 border-t border-dashed" style={{ bottom: `${g * 100}%`, borderColor: 'var(--hairline)' }}>
            <span className="absolute -top-2.5 right-0 text-[10px] text-subtle num bg-[var(--bg)] pl-2 hidden sm:block">{moneyCompact(max * g)}</span>
          </div>
        ))}
        <div className="absolute inset-0 flex items-end gap-2 sm:gap-4 pr-0 sm:pr-14">
          {months.map((m, i) => (
            <button
              key={m.month}
              className="relative flex-1 h-full flex items-end justify-center gap-1 rounded-lg focus-visible:outline-offset-4 group"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect?.(m.month)}
              aria-label={`${monthLabel(m.month, true)}: entradas ${money(m.income)}, saídas ${money(m.expense)}${onSelect ? '. Abrir o mês' : ''}`}
            >
              <span className={`absolute inset-x-0 -inset-y-0 rounded-lg transition-colors ${hover === i ? 'bg-surface' : ''}`} />
              <motion.span
                className="relative w-full max-w-[18px] rounded-t-md origin-bottom"
                style={{ height: `${(m.income / max) * 100}%`, background: 'linear-gradient(to top, var(--brand-600), var(--brand-300))' }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: 'spring', stiffness: 160, damping: 18, delay: i * 0.05 }}
              />
              <motion.span
                className="relative w-full max-w-[18px] rounded-t-md origin-bottom"
                style={{ height: `${(m.expense / max) * 100}%`, background: 'rgba(251,247,238,.22)' }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: 'spring', stiffness: 160, damping: 18, delay: 0.06 + i * 0.05 }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 sm:gap-4 pr-0 sm:pr-14 mt-3">
        {months.map((m, i) => (
          <span key={m.month} className={`flex-1 text-center text-[11px] num transition-colors ${hover === i ? 'text-ink' : 'text-subtle'}`}>{monthLabel(m.month)}</span>
        ))}
      </div>
    </div>
  )
}

// Mini barra horizontal de proporção
export function ShareBar({ value, color }) {
  return (
    <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
      <motion.div className="h-full rounded-full origin-left" style={{ background: color, width: '100%' }} initial={{ scaleX: 0 }} animate={{ scaleX: value }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  )
}
