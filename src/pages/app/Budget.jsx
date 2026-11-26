// Orçamento: um limite por mês para cada categoria, comparado com o que já saiu no mês.
// Mostra quanto falta e quanto dá para gastar por dia até o fim do mês.
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import { useData, PageHeader, LoadError } from './Shell'
import { EmptyArt } from './Overview'
import * as repo from '../../lib/repo'
import { byCategory, monthsOf } from '../../lib/insights'
import { CATEGORIES, catOf } from '../../lib/categorize'
import { parseAmount } from '../../lib/parser'
import { isMoneyHidden, money0, monthLabel, pct, todayISO } from '../../lib/format'
import { Button, Skeleton, useToast } from '../../components/ui'

const EASE = [0.22, 1, 0.36, 1]
const NO_BUDGET = new Set(['receitas', 'transferencias', 'investimentos'])

/** Limites salvos ({ categoria: centavos }) e função para mudar um deles. */
export function useBudgets() {
  const { user } = useSession()
  const [budgets, setBudgets] = useState({})
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    repo.getPref(user.id, 'budgets', {}).then((b) => { if (alive) { setBudgets(b || {}); setReady(true) } }).catch(() => setReady(true))
    return () => { alive = false }
  }, [user.id])
  const save = async (next) => {
    setBudgets(next)
    await repo.setPref(user.id, 'budgets', next)
  }
  return { budgets, ready, save }
}

// estado da barra: dentro, perto do limite, passou
const toneOf = (spent, limit) => (spent > limit ? 'var(--danger)' : spent >= limit * 0.85 ? 'var(--warning)' : 'var(--brand-300)')

function LimitInput({ value, onSave, label }) {
  const [v, setV] = useState(value ? String(Math.round(value / 100)) : '')
  const [bad, setBad] = useState(false)
  useEffect(() => { setV(value ? String(Math.round(value / 100)) : '') }, [value])
  const commit = () => {
    if (isMoneyHidden()) return
    const t = v.trim()
    if (!t) { if (value) onSave(null); return }
    const c = parseAmount(t)
    if (c == null || c <= 0) { setBad(true); return }
    setBad(false)
    if (Math.abs(c) !== value) onSave(Math.abs(c))
  }
  return (
    <div className="relative w-[132px] shrink-0">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[13px] text-subtle pointer-events-none">R$</span>
      <input className="field !min-h-[40px] !py-2 !pl-11 text-right num" inputMode="decimal" placeholder="sem limite" value={isMoneyHidden() && v ? "•••" : v} readOnly={isMoneyHidden()} title={isMoneyHidden() ? "Valores escondidos: aperte H para mostrar e editar" : undefined} aria-label={label} aria-invalid={bad || undefined}
        onChange={(e) => { setV(e.target.value); setBad(false) }} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setV(value ? String(Math.round(value / 100)) : ''); e.currentTarget.blur() } }} />
    </div>
  )
}

export default function Budget() {
  const { txs, loading, error, reload } = useData()
  const { budgets, ready, save } = useBudgets()
  const toast = useToast()

  const months = useMemo(() => monthsOf(txs), [txs])
  const ym = months[months.length - 1]
  const info = useMemo(() => {
    if (!ym) return null
    const spentBy = new Map(byCategory(txs.filter((t) => t.date.startsWith(ym))).map((c) => [c.id, c.value]))
    const past = months.slice(-4, -1)
    const avgBy = new Map(byCategory(txs.filter((t) => past.some((m) => t.date.startsWith(m)))).map((c) => [c.id, c.value / Math.max(1, past.length)]))
    const ids = CATEGORIES.map((c) => c.id).filter((id) => !NO_BUDGET.has(id) && (spentBy.has(id) || avgBy.has(id) || budgets[id]))
    const rows = ids.map((id) => ({ id, name: catOf(id).name, color: catOf(id).color, spent: spentBy.get(id) || 0, avg: avgBy.get(id) || 0, limit: budgets[id] || 0 }))
      .sort((a, b) => (b.limit ? 1 : 0) - (a.limit ? 1 : 0) || b.avg + b.spent - (a.avg + a.spent))
    // dias que faltam: só faz sentido se o mês de referência é o mês atual
    const [y, m] = ym.split('-').map(Number)
    const last = new Date(y, m, 0).getDate()
    const today = todayISO()
    const daysLeft = today.startsWith(ym) ? last - Number(today.slice(8)) + 1 : 0
    return { rows, daysLeft, hasPast: past.length > 0 }
  }, [txs, ym, months, budgets])

  if (error) return <LoadError message={error} onRetry={reload} />
  if (loading || !ready) {
    return <div><Skeleton className="h-4 w-40 mb-4" /><Skeleton className="h-10 w-80 mb-12" /><div className="grid gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div></div>
  }
  if (!info) {
    return (
      <div>
        <PageHeader kicker="Orçamento" lines={['Quanto você quer', 'gastar por mês?']} />
        <div className="flex flex-col sm:flex-row items-center gap-10 py-12 border-t hairline">
          <EmptyArt />
          <div className="text-center sm:text-left">
            <p className="t-body max-w-[46ch] mb-8">Envie um extrato e defina um limite para cada categoria. O Aurum mostra quanto já foi e quanto ainda dá para gastar por dia.</p>
            <Button variant="primary" arrow onClick={() => navigate('/app/extratos?enviar=1')}>Enviar extrato</Button>
          </div>
        </div>
      </div>
    )
  }

  const { rows, daysLeft, hasPast } = info
  const planned = rows.filter((r) => r.limit)
  const totalLimit = planned.reduce((a, r) => a + r.limit, 0)
  const totalSpent = planned.reduce((a, r) => a + r.spent, 0)
  const monthName = monthLabel(ym, true).split(' ')[0]
  const lines = !planned.length
    ? ['Quanto você quer', 'gastar por mês?']
    : totalSpent > totalLimit
      ? [<>Passou <span className="num">{money0(totalSpent - totalLimit)}</span></>, `do planejado em ${monthName}.`]
      : [<>Faltam <span className="num">{money0(totalLimit - totalSpent)}</span></>, `para o limite de ${monthName}.`]

  const setLimit = async (id, cents) => {
    const next = { ...budgets }
    if (cents) next[id] = cents
    else delete next[id]
    try { await save(next) } catch { toast('Não foi possível salvar o limite. Tente de novo.', { tone: 'danger' }) }
  }
  const suggest = async () => {
    const before = budgets
    const next = { ...budgets }
    let n = 0
    for (const r of rows) {
      if (next[r.id] || !r.avg) continue
      next[r.id] = Math.ceil(r.avg / 1000) * 1000 // arredonda para cima em R$ 10
      n++
    }
    if (!n) { toast('Todas as categorias com gasto já têm limite.'); return }
    await save(next)
    toast(`${n} ${n === 1 ? 'limite sugerido' : 'limites sugeridos'} pela média dos últimos meses`, { tone: 'success', action: { label: 'Desfazer', onClick: () => save(before) } })
  }

  return (
    <div>
      <PageHeader kicker={`Orçamento · ${monthLabel(ym, true)}`} lines={lines}>
        {hasPast && <Button variant="secondary" onClick={suggest}>Sugerir pela média</Button>}
      </PageHeader>

      {planned.length > 0 && (
        <motion.section initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mb-12 max-w-[980px]" aria-label="Resumo do orçamento">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-3">
            <span className="label !mb-0">Gasto nas categorias com limite</span>
            <span className="num text-[clamp(20px,2.2vw,28px)] font-extrabold text-ink">{money0(totalSpent)} <span className="text-subtle font-bold text-[0.6em]">de {money0(totalLimit)}</span></span>
          </div>
          <div className="h-3 rounded-full bg-surface overflow-hidden">
            <motion.div className="h-full rounded-full origin-left" style={{ width: `${Math.min(100, (totalSpent / totalLimit) * 100)}%`, background: toneOf(totalSpent, totalLimit) }}
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.15 }} />
          </div>
          {daysLeft > 0 && totalLimit > totalSpent && (
            <p className="text-[13px] text-muted mt-3">Dá para gastar <b className="text-ink num">{money0((totalLimit - totalSpent) / daysLeft)}</b> por dia nos {daysLeft} dias que faltam.</p>
          )}
          {!daysLeft && <p className="text-[13px] text-subtle mt-3">Comparado com {monthName}, o mês mais recente do seu extrato.</p>}
        </motion.section>
      )}

      <ul className="panel divide-y divide-[var(--hairline)]">
        {rows.map((r, i) => {
          const over = r.limit && r.spent > r.limit
          return (
            <motion.li key={r.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.05 + i * 0.03 }} className="px-5 sm:px-6 py-5">
              <div className="flex items-center gap-4">
                <span className="w-2 h-2 rounded-[2px] shrink-0" style={{ background: r.color }} />
                <div className="flex-1 min-w-0">
                  <button type="button" onClick={() => navigate(`/app/lancamentos?categoria=${r.id}&mes=${ym}`)} className="text-[15px] font-semibold text-ink hover:text-brand-100 transition-colors text-left">{r.name} ›</button>
                  <p className="text-[12.5px] text-subtle mt-1">
                    {r.limit
                      ? over
                        ? <><span className="text-danger">passou {money0(r.spent - r.limit)}</span> do limite</>
                        : r.spent === r.limit ? <>{money0(r.spent)} de {money0(r.limit)} · chegou ao limite</>
                        : <>{money0(r.spent)} de {money0(r.limit)} · faltam {money0(r.limit - r.spent)}{daysLeft > 0 ? ` · ${money0((r.limit - r.spent) / daysLeft)} por dia` : ''}</>
                      : <>sem limite · {money0(r.spent)} em {monthName}{r.avg ? ` · média ${money0(r.avg)}/mês` : ''}</>}
                  </p>
                </div>
                <LimitInput value={r.limit} onSave={(c) => setLimit(r.id, c)} label={`Limite mensal para ${r.name}`} />
              </div>
              {r.limit > 0 && (
                <div className="mt-4 ml-6 h-2 rounded-full bg-surface overflow-hidden relative" aria-hidden="true">
                  <motion.div className="h-full rounded-full origin-left" style={{ width: `${Math.min(100, (r.spent / r.limit) * 100)}%`, background: toneOf(r.spent, r.limit) }}
                    initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.1 + i * 0.03 }} />
                </div>
              )}
              {r.limit > 0 && <p className="sr-only">{pct(r.spent / r.limit)} do limite usado</p>}
            </motion.li>
          )
        })}
      </ul>
      <p className="text-[12.5px] text-subtle mt-4 px-1">Digite o limite e saia do campo para salvar. Deixe vazio para tirar o limite. Lançamentos marcados “não contar” ficam de fora.</p>
    </div>
  )
}
