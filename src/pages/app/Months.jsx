// Mês a mês: um mês por vez. Faixa de meses no topo, o calendário do mês "pintado"
// pelo gasto de cada dia (clique no dia para ver o que saiu), para onde foi o dinheiro
// comparado ao mês anterior e frases de destaque. ← → ou arrastar trocam o mês.
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate } from '../../App'
import { useData, LoadError } from './Shell'
import { EmptyArt } from './Overview'
import { TxDetail } from './TxDetail'
import { useBudgets } from './Budget'
import { monthReport, monthsOf } from '../../lib/insights'
import { catOf } from '../../lib/categorize'
import { dateBR, money, money0, monthLabel, pct, plural, signedMoney } from '../../lib/format'
import { spring, springSoft } from '../../lib/motion'
import { Button, CountUp, IconButton, Skeleton } from '../../components/ui'

const EASE = [0.22, 1, 0.36, 1]
const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const WEEK_FULL = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

function MonthStrip({ months, txs, current, onPick }) {
  const totals = useMemo(() => months.map((m) => txs.reduce((a, t) => (t.date.startsWith(m) && t.amount < 0 ? a - t.amount : a), 0)), [months, txs])
  const max = Math.max(1, ...totals)
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [current])
  return (
    <div ref={ref} className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1" role="tablist" aria-label="Meses">
      {months.map((m, i) => {
        const on = m === current
        return (
          <button key={m} role="tab" aria-selected={on} aria-current={on} onClick={() => onPick(m)}
            className={`relative shrink-0 w-[76px] h-[92px] rounded-[20px] flex flex-col items-center justify-end gap-2 pb-3 transition-colors ${on ? 'text-[#1a140b]' : 'text-muted hover:text-ink hover:bg-surface'}`}>
            {on && <motion.span layoutId="month-pill" transition={springSoft} className="absolute inset-0 rounded-[20px] bg-brand-100" />}
            <span className="relative w-3 h-10 flex items-end" aria-hidden="true">
              <motion.span className="w-full rounded-full origin-bottom" style={{ height: `${Math.max(8, (totals[i] / max) * 100)}%`, background: on ? 'var(--brand-700)' : 'var(--brand-400)' }}
                initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ ...spring, delay: i * 0.03 }} />
            </span>
            <span className="relative text-[12px] font-semibold num">{monthLabel(m)}</span>
          </button>
        )
      })}
    </div>
  )
}

function Totals({ r }) {
  const prevName = monthLabel(r.prev, true).split(' ')[0]
  const rows = [
    { label: 'Entrou', value: r.s.income, prev: r.ps?.income, good: 'up' },
    { label: 'Saiu', value: r.s.expense, prev: r.ps?.expense, good: 'down' },
  ]
  return (
    <div className="grid gap-6">
      {rows.map((x) => {
        const d = x.prev ? (x.value - x.prev) / x.prev : null
        const better = d == null ? null : x.good === 'up' ? d >= 0 : d <= 0
        return (
          <div key={x.label}>
            <p className="label">{x.label}</p>
            <p className="num text-[32px] font-extrabold text-ink leading-none"><CountUp value={x.value} format={(v) => money0(v)} duration={0.7} /></p>
            {d != null && Math.abs(d) >= 0.005 && (
              <p className="text-[13px] mt-2 text-muted">
                <span className={better ? 'text-success' : 'text-danger'}>{d > 0 ? '▲' : '▼'} {pct(Math.abs(d))}</span> {d > 0 ? 'a mais' : 'a menos'} que em {prevName}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Calendar({ r, selected, onSelect, lastDate }) {
  const cells = [...Array(r.firstWeekday).fill(null), ...r.days]
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2 mb-2">
        {WEEK.map((w, i) => <span key={i} className="text-center text-[11px] font-display font-bold tracking-[0.14em] text-subtle">{w}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-2">
        {cells.map((d, i) => {
          if (!d) return <span key={'e' + i} />
          const future = d.date > lastDate
          const k = Math.min(1, d.out / r.maxDay)
          const alpha = d.out ? 0.14 + 0.8 * Math.pow(k, 0.7) : 0
          const dark = alpha > 0.55
          const on = selected === d.date
          return (
            <motion.button key={d.date} type="button" disabled={future} onClick={() => onSelect(d.date)}
              initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: future ? 0.3 : 1, scale: 1 }} transition={{ ...spring, delay: i * 0.008 }}
              whileTap={{ scale: 0.92 }}
              aria-pressed={on}
              aria-label={`${dateBR(d.date)}: ${d.out ? `saíram ${money(d.out)}` : 'sem saídas'}${d.in ? `, entraram ${money(d.in)}` : ''}`}
              className={`relative aspect-square rounded-[10px] sm:rounded-[12px] border text-left p-1 sm:p-2 transition-shadow ${on ? 'border-brand-200 shadow-[0_0_0_2px_rgb(var(--brand-200-rgb))]' : 'border-line hover:border-[var(--border-strong)]'}`}
              style={{ background: d.out ? `rgb(var(--brand-400-rgb) / ${alpha})` : 'rgba(255,248,236,.025)' }}>
              <span className={`num text-[11px] sm:text-[12px] font-semibold ${dark ? 'text-[#1a140b]' : 'text-muted'}`}>{Number(d.date.slice(8))}</span>
              {d.in > 0 && <span className="absolute right-1 top-1 sm:right-2 sm:top-2 w-2 h-2 rounded-full bg-success" aria-hidden="true" />}
              {d.out > 0 && <span className={`hidden md:block absolute left-2 bottom-1 text-[10px] num ${dark ? 'text-[#1a140b]/75' : 'text-subtle'}`}>{money0(d.out).replace('R$', '').trim()}</span>}
            </motion.button>
          )
        })}
      </div>
      <div className="flex items-center gap-4 mt-4 text-[12px] text-subtle">
        <span className="flex items-center gap-2">menos
          {[0.14, 0.4, 0.65, 0.94].map((a) => <span key={a} className="w-3 h-3 rounded-[3px]" style={{ background: `rgb(var(--brand-400-rgb) / ${a})` }} />)}
          mais gasto</span>
        <span className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-success" />entrou dinheiro</span>
      </div>
    </div>
  )
}

function DayDetail({ r, date }) {
  const d = r.days.find((x) => x.date === date)
  if (!d) return null
  const wd = WEEK_FULL[new Date(date + 'T12:00:00').getDay()]
  const list = [...d.txs].sort((a, b) => a.amount - b.amount)
  return (
    <AnimatePresence mode="wait">
      <motion.div key={date} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease: EASE }}>
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <p className="text-[15px] font-semibold text-ink">{cap(wd)}, {dateBR(date)}</p>
          {d.out > 0 && <p className="num text-[15px] font-bold text-ink">{money(d.out)}</p>}
        </div>
        {!list.length ? (
          <p className="t-sec">Nenhum lançamento neste dia.</p>
        ) : (
          <ul>
            {list.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2 border-b hairline last:border-0">
                <span className="w-2 h-2 rounded-[2px] shrink-0" style={{ background: catOf(t.category).color }} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] text-ink truncate">{t.note || t.description}</span>
                  <span className="block text-[12px] text-subtle truncate">{catOf(t.category).name}{t.note ? ` · ${t.description}` : ''}</span>
                </span>
                <span className={`num text-[14px] font-semibold whitespace-nowrap ${t.amount > 0 ? 'text-success' : 'text-ink'}`}>{signedMoney(t.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </motion.div>
    </AnimatePresence>
  )
}

function Categories({ r, onOpen, budgets }) {
  const total = r.s.expense || 1
  const shown = r.cats.slice(0, 6)
  const prevName = monthLabel(r.prev, true).split(' ')[0]
  return (
    <div>
      {/* uma barra só, dividida pelas categorias */}
      <div className="flex h-5 rounded-full overflow-hidden gap-[2px] mb-6" role="list" aria-label="Divisão das saídas por categoria">
        {r.cats.map((c, i) => (
          <motion.button key={c.id} type="button" role="listitem" onClick={() => onOpen(c.id)} title={`${c.name}: ${money0(c.value)}`}
            aria-label={`${c.name}: ${money0(c.value)}, ${pct(c.value / total)}. Ver lançamentos`}
            className="h-full origin-left hover:brightness-110" style={{ width: `${(c.value / total) * 100}%`, background: c.color, minWidth: 4 }}
            initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 0.1 + i * 0.04 }} />
        ))}
      </div>
      <ul className="grid sm:grid-cols-2 gap-x-8">
        {shown.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onOpen(c.id)} className="w-full flex items-center gap-3 py-3 border-b hairline text-left group">
              <span className="w-2 h-2 rounded-[2px] shrink-0" style={{ background: c.color }} />
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] text-ink truncate group-hover:text-brand-100 transition-colors">{c.name}</span>
                {r.ps && (
                  <span className="block text-[12px] text-subtle">
                    {c.prev === 0 ? `não teve em ${prevName}` : c.diff === 0 ? `igual a ${prevName}` : <><span className={c.diff > 0 ? 'text-danger' : 'text-success'}>{c.diff > 0 ? '+' : '−'}{money0(Math.abs(c.diff))}</span> vs {prevName}</>}
                  </span>
                )}
                {budgets?.[c.id] > 0 && (
                  <span className={`block text-[12px] ${c.value > budgets[c.id] ? 'text-danger' : 'text-subtle'}`}>
                    {c.value > budgets[c.id] ? `passou ${money0(c.value - budgets[c.id])} do limite` : `${pct(c.value / budgets[c.id])} do limite de ${money0(budgets[c.id])}`}
                  </span>
                )}
              </span>
              <span className="num text-[14px] font-semibold text-ink whitespace-nowrap">{money0(c.value)}</span>
              <span className="text-subtle text-[13px]" aria-hidden="true">›</span>
            </button>
          </li>
        ))}
      </ul>
      {r.cats.length > shown.length && <p className="text-[12px] text-subtle mt-3">e mais {plural(r.cats.length - shown.length, 'categoria', 'categorias')} na barra acima</p>}
    </div>
  )
}

export default function Months({ route }) {
  const { txs, loading, error, reload } = useData()
  const { budgets } = useBudgets()
  const months = useMemo(() => monthsOf(txs), [txs])
  const asked = new URLSearchParams(route.split('?')[1] || '').get('m')
  const [ym, setYm] = useState(asked)
  const current = months.includes(ym) ? ym : months[months.length - 1]
  const idx = months.indexOf(current)
  const [dir, setDir] = useState(0)
  const r = useMemo(() => (current ? monthReport(txs, current) : null), [txs, current])
  const lastDate = useMemo(() => txs.reduce((m, t) => (t.date > m ? t.date : m), ''), [txs])
  const [day, setDay] = useState(null)
  const [detail, setDetail] = useState(null)

  // dia aberto ao trocar de mês: o mais caro
  useEffect(() => {
    if (!r) return
    const top = r.days.reduce((a, d) => (d.out > (a?.out || 0) ? d : a), null)
    setDay(top?.date || r.days.find((d) => d.txs.length)?.date || null)
  }, [r?.ym]) // eslint-disable-line react-hooks/exhaustive-deps

  const go = (m) => {
    if (!m || m === current) return
    setDir(months.indexOf(m) > idx ? 1 : -1)
    setYm(m)
    history.replaceState(null, '', `#/app/mes?m=${m}`)
  }
  const step = (n) => go(months[idx + n])

  useEffect(() => {
    const on = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  const openCategory = (cat) => navigate(`/app/lancamentos?categoria=${cat}&mes=${current}`)
  const openStore = (st) => navigate(`/app/lancamentos?${new URLSearchParams({ loja: st.key, lojaNome: st.name, mes: current })}`)

  if (error) return <LoadError message={error} onRetry={reload} />

  if (loading) {
    return (
      <div>
        <Skeleton className="h-4 w-40 mb-4" /><Skeleton className="h-10 w-80 mb-10" />
        <Skeleton className="h-[92px] mb-8" />
        <div className="grid xl:grid-cols-12 gap-5"><Skeleton className="xl:col-span-5 h-[320px]" /><Skeleton className="xl:col-span-7 h-[420px]" /></div>
      </div>
    )
  }

  if (!r) {
    return (
      <div>
        <p className="kicker mb-4">Mês a mês</p>
        <h1 className="t-page mb-10"><span className="block">Cada mês,</span><span className="block dim">por inteiro.</span></h1>
        <div className="flex flex-col sm:flex-row items-center gap-10 py-12 border-t hairline">
          <EmptyArt />
          <div className="text-center sm:text-left">
            <p className="t-body max-w-[46ch] mb-8">Envie um extrato e cada mês ganha o seu calendário de gastos, para onde foi o dinheiro e o que mudou em relação ao mês anterior.</p>
            <Button variant="primary" arrow onClick={() => navigate('/app/extratos?enviar=1')}>Enviar extrato</Button>
          </div>
        </div>
      </div>
    )
  }

  const title = r.s.net >= 0
    ? [<>Sobraram <span className="num">{money0(r.s.net)}</span></>, r.s.savingsRate != null ? `${pct(r.s.savingsRate)} do que entrou.` : 'neste mês.']
    : [<>Saíram <span className="num">{money0(-r.s.net)}</span></>, 'a mais do que entrou.']

  return (
    <div>
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-8">
        <div className="min-w-0">
          <p className="kicker mb-4">Mês a mês · {monthLabel(current, true)}</p>
          {/* troca de mês: cada linha sai por cima da máscara e a nova sobe por baixo */}
          <h1 className="t-page !text-[clamp(28px,3.2vw,40px)]">
            {title.map((l, i) => (
              <span key={i} className="mask relative">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={current} className={`block ${i ? 'dim' : ''}`}
                    initial={{ y: '110%' }}
                    animate={{ y: '0%', transition: { duration: 0.62, ease: EASE, delay: 0.1 + i * 0.07 } }}
                    exit={{ y: '-110%', transition: { duration: 0.3, ease: [0.7, 0, 0.84, 0], delay: i * 0.04 } }}>
                    {l}
                  </motion.span>
                </AnimatePresence>
              </span>
            ))}
          </h1>
        </div>
        <div className="flex items-center gap-2 self-start xl:self-auto">
          <IconButton icon="chevron" label="Mês anterior" className="rotate-180" disabled={idx <= 0} onClick={() => step(-1)} />
          <IconButton icon="chevron" label="Próximo mês" disabled={idx >= months.length - 1} onClick={() => step(1)} />
        </div>
      </div>

      <div className="mb-8"><MonthStrip months={months} txs={txs} current={current} onPick={go} /></div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={current}
          initial={{ opacity: 0, x: 56 * dir }}
          animate={{ opacity: 1, x: 0, transition: { duration: 0.6, ease: EASE } }}
          exit={{ opacity: 0, x: -56 * dir, transition: { duration: 0.28, ease: [0.7, 0, 0.84, 0] } }}>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-5 grid gap-5 content-start min-w-0">
              <section className="panel p-6 sm:p-8" aria-label="Totais do mês">
                <Totals r={r} />
              </section>
              <section className="panel p-6 sm:p-8" aria-label="Destaques do mês">
                <p className="kicker !text-subtle mb-4">Destaques</p>
                <ul>
                  {r.facts.map((f) => (
                    <li key={f.id} className="py-3 border-b hairline last:border-0">
                      <button type="button" disabled={!f.cat && !f.store} onClick={() => (f.cat ? openCategory(f.cat) : f.store && openStore(f.store))} className="w-full text-left flex items-baseline justify-between gap-4 disabled:cursor-default group">
                        <span className="min-w-0">
                          <span className="label !mb-1">{f.label}</span>
                          <span className={`block text-[14px] text-[var(--text-body)] ${f.cat || f.store ? "group-hover:text-ink" : ""}`}>{f.text}{f.cat || f.store ? " ›" : ""}</span>
                        </span>
                        <span className={`num text-[20px] font-extrabold whitespace-nowrap ${f.id === 'up' ? 'text-danger' : f.id === 'down' ? 'text-success' : 'text-ink'}`}>{f.value}</span>
                      </button>
                    </li>
                  ))}
                  {!r.facts.length && <li className="t-sec">Poucos lançamentos neste mês para tirar conclusões.</li>}
                </ul>
              </section>
            </div>

            <section className="xl:col-span-7 panel p-6 sm:p-8 min-w-0" aria-label="Calendário de gastos">
              <div className="flex items-baseline justify-between gap-4 mb-6">
                <p className="kicker !text-subtle">Dia a dia</p>
                <p className="hidden sm:block text-[12px] text-subtle">toque num dia para ver o que saiu</p>
              </div>
              <motion.div drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.12} onDragEnd={(_, i) => { if (i.offset.x < -60) step(1); if (i.offset.x > 60) step(-1) }} style={{ touchAction: 'pan-y' }}>
                <Calendar r={r} selected={day} onSelect={setDay} lastDate={lastDate} />
              </motion.div>
              <div className="mt-6 pt-6 border-t hairline"><DayDetail r={r} date={day} /></div>
            </section>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 mt-5">
            <section className="xl:col-span-7 panel p-6 sm:p-8 min-w-0" aria-label="Para onde foi">
              <div className="flex items-baseline justify-between gap-4 mb-6">
                <p className="kicker !text-subtle">Para onde foi</p>
                <p className="text-[12px] text-subtle">{r.ps ? `comparado a ${monthLabel(r.prev, true)}` : 'primeiro mês com dados'}</p>
              </div>
              {r.cats.length ? <Categories r={r} onOpen={openCategory} budgets={budgets} /> : <p className="t-sec">Nenhuma saída neste mês.</p>}
            </section>
            <section className="xl:col-span-5 panel p-6 sm:p-8 min-w-0" aria-label="Maiores gastos do mês">
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <p className="kicker !text-subtle">Maiores gastos</p>
                {!!r.top.length && <button className="text-[13px] text-muted hover:text-ink min-h-[44px] -my-3" onClick={() => navigate(`/app/lancamentos?tipo=saidas&ordem=valor&mes=${current}`)}>Ver todos ›</button>}
              </div>
              <ul>
                {r.top.map((t, i) => (
                  <li key={t.id} className="border-b hairline last:border-0">
                    <button type="button" onClick={() => setDetail(t)} aria-label={`${t.description}, ${money(-t.amount)}. Ver detalhes`}
                      className="w-full text-left py-3 group rounded-[14px] hover:bg-surface transition-colors -mx-2 px-2" style={{ width: 'calc(100% + 16px)' }}>
                    <div className="flex items-baseline gap-3 mb-2">
                      <span className="num text-[12px] text-subtle w-5">{i + 1}</span>
                      <span className="flex-1 min-w-0 text-[14px] text-ink truncate">{t.note || t.description}</span>
                      <span className="num text-[14px] font-semibold text-ink whitespace-nowrap">{money(-t.amount)}</span>
                    </div>
                    <div className="ml-8 h-1 rounded-full bg-surface overflow-hidden">
                      <motion.div className="h-full rounded-full origin-left" style={{ width: `${(t.amount / r.top[0].amount) * 100}%`, background: catOf(t.category).color }}
                        initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, ease: EASE, delay: 0.15 + i * 0.05 }} />
                    </div>
                    <p className="ml-8 mt-2 text-[12px] text-subtle">{catOf(t.category).name} · {dateBR(t.date)} <span className="inline-block transition-transform group-hover:translate-x-1" aria-hidden="true">›</span></p>
                    </button>
                  </li>
                ))}
                {!r.top.length && <li className="t-sec">Nenhuma saída neste mês.</li>}
              </ul>
            </section>
          </div>
        </motion.div>
      </AnimatePresence>
      <TxDetail tx={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
