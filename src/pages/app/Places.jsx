// Lugares: onde a pessoa já comprou e quantas vezes (agrupado pelo nome da loja).
import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import { useData, PageHeader, LoadError } from './Shell'
import { EmptyArt } from './Overview'
import { TxDetail, useSaveDetail } from './TxDetail'
import { CategoryChip } from './Transactions'
import { CATEGORIES, catOf, merchantKey, merchantName, normalize, storeRuleKey } from '../../lib/categorize'
import { dateBR, money, plural } from '../../lib/format'
import { spring, springSoft } from '../../lib/motion'
import { Button, Icon, Segmented, Skeleton } from '../../components/ui'

function groupStores(txs, learned) {
  const map = new Map()
  for (const t of txs) {
    if (t.ignored) continue
    if (t.amount >= 0) continue
    const key = merchantKey(t.description)
    if (!map.has(key)) map.set(key, { key, names: new Map(), count: 0, total: 0, last: '', cats: new Map(), txs: [] })
    const g = map.get(key)
    const n = merchantName(t.description)
    g.names.set(n, (g.names.get(n) || 0) + 1)
    g.count++
    g.total += -t.amount
    if (t.date > g.last) g.last = t.date
    g.cats.set(t.category, (g.cats.get(t.category) || 0) + 1)
    g.txs.push(t)
  }
  return [...map.values()].map((g) => ({
    ...g,
    name: [...g.names.entries()].sort((a, b) => b[1] - a[1])[0][0],
    mainCat: [...g.cats.entries()].sort((a, b) => b[1] - a[1])[0][0],
    rule: learned['loja:' + g.key] || null,
    txs: g.txs.sort((a, b) => b.date.localeCompare(a.date) || (b.time || '').localeCompare(a.time || '')),
  }))
}

function StoreRow({ s, rank, max, open, onToggle, onDetail }) {
  const openStore = (x) => navigate(`/app/lancamentos?${new URLSearchParams({ loja: x.key, lojaNome: x.name })}`)
  const save = useSaveDetail()
  const [busy, setBusy] = useState(false)
  const setRule = async (cat) => {
    const t = s.txs[0]
    setBusy(true)
    await save(t, cat ? { category: cat, note: t.note, allStore: true } : { category: t.category, note: t.note, allStore: false })
    setBusy(false)
  }
  return (
    <li className="border-b hairline last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full grid grid-cols-[22px_minmax(0,1fr)_auto] sm:grid-cols-[40px_minmax(0,1fr)_200px_auto] items-center gap-3 sm:gap-4 px-4 sm:px-5 py-4 text-left hover:bg-[rgba(255,248,236,.02)] transition-colors">
        <span className="num text-[13px] text-subtle">{String(rank).padStart(2, '0')}</span>
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold text-ink leading-snug break-words sm:truncate">{s.name}</span>
          <span className="flex items-center gap-2 text-[12.5px] text-subtle mt-1">
            {s.rule ? (
              <><Icon name="check" size={13} stroke={2.4} className="text-brand-300" /> Sempre {catOf(s.rule).name}</>
            ) : (
              <><span className="dot" style={{ background: catOf(s.mainCat).color }} />{catOf(s.mainCat).name}{s.cats.size > 1 && ` e mais ${s.cats.size - 1}`}</>
            )}
          </span>
        </span>
        <span className="hidden sm:block h-[3px] rounded-full bg-surface-2 overflow-hidden" aria-hidden="true">
          <motion.span className="block h-full origin-left rounded-full bg-brand-400" initial={{ scaleX: 0 }} animate={{ scaleX: s.count / max }} transition={spring} />
        </span>
        <span className="flex items-center gap-2 sm:gap-4">
          <span className="text-right">
            <span className="block num text-[13.5px] sm:text-[15px] font-bold text-ink whitespace-nowrap">{plural(s.count, 'compra', 'compras')}</span>
            <span className="block num text-[12.5px] text-subtle mt-1">{money(s.total)}</span>
          </span>
          <Icon name="chevron" size={14} className={`text-subtle transition-transform duration-300 ${open ? 'rotate-90' : ''}`} />
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1, transition: { ...springSoft, opacity: { duration: 0.2 } } }} exit={{ height: 0, opacity: 0, transition: { duration: 0.2 } }} className="overflow-hidden">
            <div className="px-5 pb-5 sm:pl-[76px]">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 mb-4 p-4 rounded-[14px] bg-surface border border-line">
                <label htmlFor={`rule-${s.key}`} className="text-[13.5px] text-muted flex-1">Todas as compras em <b className="text-ink">{s.name}</b> pertencem a</label>
                <select id={`rule-${s.key}`} className="field !min-h-[40px] !py-2 sm:!w-[240px]" value={s.rule || ''} disabled={busy} onChange={(e) => setRule(e.target.value)}>
                  <option value="">Escolho uma por uma</option>
                  {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <p className="text-[12.5px] text-subtle">Última compra em {dateBR(s.last)} · média de {money(Math.round(s.total / s.count))}</p>
                <Button size="sm" variant="secondary" arrow onClick={() => openStore(s)}>Ver os {s.count} gastos</Button>
              </div>
              <ul>
                {s.txs.slice(0, 30).map((t) => (
                  <li key={t.id} className="grid grid-cols-[auto_1fr_auto] sm:grid-cols-[96px_minmax(0,1fr)_auto_104px] items-center gap-x-4 gap-y-1 py-3 border-b hairline last:border-0">
                    <span className="num text-[13px] text-muted">{dateBR(t.date)}</span>
                    <span className="min-w-0 text-[13.5px] truncate">{t.note ? <>{t.note}<span className="text-subtle"> · {t.description}</span></> : <span className="text-subtle">{t.description}</span>}</span>
                    <span className="col-start-2 sm:col-start-auto row-start-2 sm:row-start-auto justify-self-start"><CategoryChip t={t} onClick={() => onDetail(t)} /></span>
                    <span className="num text-[13.5px] font-semibold text-right text-ink">{money(-t.amount)}</span>
                  </li>
                ))}
                {s.txs.length > 30 && <li className="pt-3"><button type="button" onClick={() => openStore(s)} className="text-[13px] text-muted hover:text-ink min-h-[44px]">e mais {s.txs.length - 30}: ver todas em Lançamentos ›</button></li>}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  )
}

export default function Places() {
  const { user } = useSession()
  const { txs, loading, error, reload } = useData()
  const [sort, setSort] = useState('count')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [detail, setDetail] = useState(null)

  const stores = useMemo(() => groupStores(txs, user.learned || {}), [txs, user.learned])
  const list = useMemo(() => {
    const nq = normalize(q)
    const l = stores.filter((s) => !nq || normalize(s.name).includes(nq))
    if (sort === 'count') l.sort((a, b) => b.count - a.count || b.total - a.total)
    if (sort === 'total') l.sort((a, b) => b.total - a.total)
    if (sort === 'az') l.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    return l
  }, [stores, sort, q])
  const max = Math.max(1, ...stores.map((s) => s.count))
  const purchases = stores.reduce((a, s) => a + s.count, 0)

  if (error) return <LoadError message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader kicker="Lugares · Onde você compra" lines={['Cada lugar,', 'quantas vezes.']} />
      {loading ? (
        <div className="grid gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : !stores.length ? (
        <div className="panel flex flex-col items-center text-center px-6 py-16">
          <div className="mb-8"><EmptyArt /></div>
          <h2 className="t-card text-[22px] mb-3">Nenhum lugar por aqui ainda.</h2>
          <p className="t-sec max-w-[44ch] mb-8">Assim que você enviar um extrato, cada loja aparece aqui com quantas compras você fez e quanto gastou.</p>
          <Button variant="primary" arrow onClick={() => navigate('/app/extratos?enviar=1')}>Enviar extrato</Button>
        </div>
      ) : (
        <>
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center mb-6">
            <div className="relative flex-1 min-w-0">
              <Icon name="search" size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
              <input className="field !pl-11" placeholder="Buscar lugar" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar lugar" />
            </div>
            <Segmented size="sm" label="Ordenar" value={sort} onChange={setSort} options={[{ id: 'count', label: 'Mais compras' }, { id: 'total', label: 'Mais gasto' }, { id: 'az', label: 'A–Z' }]} />
          </div>
          <p className="text-[13px] text-muted mb-3 px-1">{plural(stores.length, 'lugar', 'lugares')} · {plural(purchases, 'compra', 'compras')}</p>
          {!list.length ? (
            <div className="panel p-10 text-center">
              <p className="t-card mb-2">Nenhum lugar com esse nome.</p>
              <Button variant="secondary" onClick={() => setQ('')}>Limpar busca</Button>
            </div>
          ) : (
            <ul className="panel overflow-hidden">
              {list.slice(0, 120).map((s, i) => (
                <StoreRow key={s.key} s={s} rank={i + 1} max={max} open={open === s.key} onToggle={() => setOpen((o) => (o === s.key ? null : s.key))} onDetail={setDetail} />
              ))}
            </ul>
          )}
        </>
      )}
      <TxDetail tx={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
