// Visão geral: o título é o resultado do período e entradas × saídas aparecem uma
// contra a outra; abaixo, fluxo mensal, categorias, dicas, maiores gastos e recorrentes.
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import { useData, LoadError } from './Shell'
import { PERIODS, byCategory, byMonth, filterPeriod, recurring, summary, tips, topExpenses } from '../../lib/insights'
import { catOf } from '../../lib/categorize'
import { dateShort, money, money0, pct, plural } from '../../lib/format'
import * as repo from '../../lib/repo'
import { Button, CountUp, Icon, Segmented, Skeleton } from '../../components/ui'
import { Donut, FlowBars } from '../../components/charts'
import { TxDetail } from './TxDetail'

const EASE = [0.22, 1, 0.36, 1]
const TONE = { success: 'var(--success)', warning: 'var(--warning)', danger: 'var(--danger)', brand: 'var(--brand-300)' }
const OUT_COLOR = 'rgba(251,247,238,.28)'

export function EmptyArt() {
  return (
    <div className="relative w-[200px] h-[150px]" aria-hidden="true">
      <div className="float-loop absolute inset-0">
        <div className="absolute left-6 right-6 top-2 bottom-8 rounded-2xl" style={{ background: 'linear-gradient(170deg,#fbf6ea,#efe4cc)', boxShadow: '0 30px 60px -30px rgba(0,0,0,.7)' }}>
          {[0.8, 0.6, 0.72, 0.5].map((w, i) => <span key={i} className="absolute h-[6px] rounded-full bg-[#d6c8aa]" style={{ left: 18, top: 20 + i * 18, width: `${w * 80}%` }} />)}
        </div>
        <div className="absolute right-2 bottom-4 h-12 w-12 rounded-full grid place-items-center text-[#1a140b]" style={{ background: 'radial-gradient(circle at 35% 30%, var(--brand-200), var(--brand-500))', boxShadow: 'var(--shadow-float)' }}><Icon name="upload" size={20} stroke={2.2} /></div>
      </div>
      <div className="float-shadow absolute bottom-0 left-1/2 -translate-x-1/2 w-[140px] h-4 rounded-[50%]" style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,.55), transparent)' }} />
    </div>
  )
}

// Entrou × saiu: duas barras na mesma escala, uma em cima da outra
function Balance({ s, months }) {
  const max = Math.max(1, s.income, s.expense)
  const rows = [
    { label: 'Entrou', value: s.income, color: 'var(--brand-300)' },
    { label: 'Saiu', value: s.expense, color: OUT_COLOR },
  ]
  return (
    <div className="grid gap-6">
      {rows.map((r, i) => (
        <div key={r.label}>
          <div className="flex items-baseline justify-between gap-4 mb-3">
            <span className="label !mb-0 flex items-center gap-2"><span className="w-2 h-2 rounded-[2px]" style={{ background: r.color }} />{r.label}</span>
            <span className="num text-[clamp(22px,2.4vw,30px)] font-extrabold text-ink leading-none"><CountUp value={r.value} format={(v) => money0(v)} /></span>
          </div>
          <div className="h-3 rounded-full bg-surface overflow-hidden">
            <motion.div className="h-full rounded-full origin-left" style={{ width: `${(r.value / max) * 100}%`, background: r.color }}
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.15 + i * 0.08 }} />
          </div>
        </div>
      ))}
      <p className="text-[13px] text-subtle">
        {plural(s.count, 'lançamento', 'lançamentos')} · em média {money0(s.income / Math.max(1, months.length))} entrando e {money0(s.expense / Math.max(1, months.length))} saindo por mês
      </p>
    </div>
  )
}

function headline(s) {
  if (s.net < 0) return [<>Saíram <span className="num">{money0(-s.net)}</span></>, 'a mais do que entrou.']
  if (s.net > 0) return [<>Sobraram <span className="num">{money0(s.net)}</span></>, s.savingsRate != null ? `${pct(s.savingsRate)} do que entrou.` : 'no período.']
  return ['Entrou e saiu', 'o mesmo valor.']
}

export default function Overview() {
  const { user } = useSession()
  const { txs, loading, error, reload } = useData()
  const [period, setPeriod] = useState('90d')
  const [detail, setDetail] = useState(null)
  useEffect(() => { repo.getPref(user.id, 'period', '90d').then(setPeriod).catch(() => {}) }, [user.id])
  const changePeriod = (p) => { setPeriod(p); repo.setPref(user.id, 'period', p).catch(() => {}) }

  const data = useMemo(() => {
    const list = filterPeriod(txs, period)
    return { list, s: summary(list), cats: byCategory(list), months: byMonth(list, 12), top: topExpenses(list, 5), tips: tips(list), rec: recurring(txs).slice(0, 4) }
  }, [txs, period])

  if (error) return <LoadError message={error} onRetry={reload} />

  const periodLabel = PERIODS.find((p) => p.id === period)?.label
  const lines = !loading && txs.length ? headline(data.s) : ['Seu painel', 'começa pelo extrato.']
  const header = (
    <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-12">
      <div>
        <p className="kicker mb-4">Visão geral · {txs.length ? periodLabel : 'Início'}</p>
        <h1 className="t-page !text-[clamp(28px,3.2vw,40px)]"><span className="block">{lines[0]}</span><span className="block dim">{lines[1]}</span></h1>
      </div>
      {!!txs.length && <div className="self-start xl:self-auto"><Segmented label="Período" value={period} onChange={changePeriod} options={PERIODS} /></div>}
    </div>
  )

  if (loading) {
    return (
      <div>
        {header}
        <div className="grid gap-6 mb-12"><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
        <div className="grid xl:grid-cols-12 gap-12"><Skeleton className="xl:col-span-7 h-[300px]" /><Skeleton className="xl:col-span-5 h-[300px]" /></div>
      </div>
    )
  }

  if (!txs.length) {
    return (
      <div>
        {header}
        <div className="flex flex-col sm:flex-row items-center gap-10 py-12 border-t hairline">
          <EmptyArt />
          <div className="text-center sm:text-left">
            <p className="t-body max-w-[46ch] mb-8">Envie o arquivo do banco (CSV ou OFX). Entradas, saídas, categorias e dicas aparecem aqui assim que ele for lido.</p>
            <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
              <Button variant="primary" arrow onClick={() => navigate('/app/extratos?enviar=1')}>Enviar extrato</Button>
              <Button variant="secondary" onClick={() => navigate('/app/extratos?exemplo=1')}>Usar dados de exemplo</Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const { s, cats, months, top, rec } = data
  // clicar numa categoria abre os lançamentos dela, no mesmo período
  // "Ver todos" dos maiores gastos: saídas do mesmo período, das maiores para as menores
  const openBiggest = () => {
    const q = new URLSearchParams({ tipo: 'saidas', ordem: 'valor' })
    if (period !== 'all' && data.list.length) {
      q.set('desde', data.list.reduce((m, t) => (t.date < m ? t.date : m), data.list[0].date))
      q.set('periodo', periodLabel)
    }
    navigate('/app/lancamentos?' + q.toString())
  }
  const openCategory = (c) => {
    const q = new URLSearchParams({ categoria: c.id })
    if (period !== 'all' && data.list.length) {
      q.set('desde', data.list.reduce((m, t) => (t.date < m ? t.date : m), data.list[0].date))
      q.set('periodo', periodLabel)
    }
    navigate('/app/lancamentos?' + q.toString())
  }
  return (
    <div>
      {header}

      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: EASE }} className="mb-12 max-w-[980px]">
        <Balance s={s} months={months} />
      </motion.div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 panel p-6 sm:p-8 min-w-0" aria-label="Fluxo mensal">
          <div className="flex items-center justify-between mb-6">
            <p className="kicker !text-subtle">Fluxo mês a mês</p>
            <button className="text-[13px] text-muted hover:text-ink min-h-[44px] -my-3" onClick={() => navigate('/app/mes')}>Ver mês a mês ›</button>
          </div>
          <FlowBars months={months} onSelect={(m) => navigate(`/app/mes?m=${m}`)} />
        </section>
        <section className="xl:col-span-5 panel p-6 sm:p-8 min-w-0" aria-label="Gastos por categoria">
          <div className="flex items-center justify-between mb-6">
            <p className="kicker !text-subtle">Para onde foi</p>
            <button className="text-[13px] text-muted hover:text-ink min-h-[44px]" onClick={() => navigate('/app/lancamentos')}>Ver lançamentos ›</button>
          </div>
          {cats.length ? <Donut data={cats} size={220} onSelect={openCategory} /> : <p className="t-sec">Nenhuma saída no período.</p>}
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 mt-5">
        <section className="xl:col-span-7 min-w-0" aria-label="Dicas">
          <div className="flex items-baseline justify-between mb-4 mt-6">
            <h2 className="t-card">Dicas para você</h2>
            <span className="text-[12px] text-subtle">calculadas com os seus números</span>
          </div>
          <div className="grid gap-3">
            {data.tips.map((t, i) => (
              <motion.article key={t.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06, duration: 0.6, ease: EASE }} className="panel p-5 sm:p-6 flex gap-4">
                <span className="dot mt-[7px]" style={{ background: TONE[t.tone] }} />
                <div className="min-w-0">
                  <h3 className="text-[15px] font-semibold text-ink mb-1">{t.title}</h3>
                  <p className="t-sec">{t.body}</p>
                </div>
              </motion.article>
            ))}
            <button onClick={() => navigate('/app/assistente')} className="panel p-5 sm:p-6 flex items-center gap-4 text-left hover:bg-surface-2 transition-colors group">
              <Icon name="chat" className="text-brand-300" />
              <span className="flex-1 text-sm">Pergunte ao assistente sobre os seus gastos</span>
              <span className="text-brand-200 transition-transform group-hover:translate-x-1">›</span>
            </button>
          </div>
        </section>
        <section className="xl:col-span-5 min-w-0" aria-label="Maiores gastos e recorrentes">
          <div className="flex items-baseline justify-between gap-4 mb-4 mt-6">
            <h2 className="t-card">Maiores gastos</h2>
            {!!top.length && <button className="text-[13px] text-muted hover:text-ink min-h-[44px] -my-3" onClick={openBiggest}>Ver todos ›</button>}
          </div>
          <ul className="panel divide-y divide-[var(--hairline)] overflow-hidden">
            {top.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => setDetail(t)} aria-label={`${t.description}, ${money(-t.amount)}. Ver detalhes`}
                  className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-surface transition-colors group">
                  <span className="dot shrink-0" style={{ background: catOf(t.category).color }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-ink truncate">{t.note || t.description}</p>
                    <p className="text-[12px] text-subtle truncate">{catOf(t.category).name} · {dateShort(t.date)}{t.note ? ` · ${t.description}` : ''}</p>
                  </div>
                  <span className="num text-sm font-semibold text-ink whitespace-nowrap shrink-0">{money(-t.amount)}</span>
                  <span className="text-subtle text-[13px] transition-transform group-hover:translate-x-1" aria-hidden="true">›</span>
                </button>
              </li>
            ))}
            {!top.length && <li className="p-5 t-sec">Nenhuma saída no período.</li>}
          </ul>
          {!!rec.length && (
            <>
              <h2 className="t-card mb-4 mt-8">Cobranças recorrentes</h2>
              <ul className="panel divide-y divide-[var(--hairline)]">
                {rec.map((r) => (
                  <li key={r.description} className="flex items-center gap-4 px-5 py-4">
                    <span className="dot shrink-0" style={{ background: catOf(r.category).color }} />
                    <p className="flex-1 min-w-0 text-sm truncate">{r.description}</p>
                    <span className="num text-sm text-muted whitespace-nowrap shrink-0">{money(r.monthly)}<span className="text-subtle">/mês</span></span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
      <TxDetail tx={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
