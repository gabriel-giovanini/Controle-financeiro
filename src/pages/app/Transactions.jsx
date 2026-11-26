// Lançamentos: lista com busca, filtros e edição direta
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import { useData, PageHeader, LoadError } from './Shell'
import { EmptyArt } from './Overview'
import * as repo from '../../lib/repo'
import { CATEGORIES, catOf, merchantKey, normalize } from '../../lib/categorize'
import { TxDetail } from './TxDetail'
import { findDuplicates } from '../../lib/dedupe'
import { parseAmount } from '../../lib/parser'
import { dateBR, monthLabel, money, plural, signedMoney, todayISO } from '../../lib/format'
import { Button, ConfirmModal, Field, Icon, IconButton, Modal, SavedIndicator, Segmented, Skeleton, useToast } from '../../components/ui'
import { springSoft } from '../../lib/motion'

const PAGE = 60

function DescEditor({ t, onSave }) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(t.description)
  const [flash, setFlash] = useState(false)
  const ref = useRef(null)
  useEffect(() => { if (editing) { ref.current?.focus(); ref.current?.select() } }, [editing])
  useEffect(() => { setVal(t.description) }, [t.description])
  const commit = async () => {
    const v = val.trim()
    setEditing(false)
    if (!v || v === t.description) { setVal(t.description); return }
    const ok = await onSave(v)
    if (ok) { setFlash(true); setTimeout(() => setFlash(false), 1100) }
  }
  if (editing) {
    return (
      <input
        ref={ref}
        className="field !min-h-[36px] !py-1.5 !px-3 !text-sm"
        value={val}
        maxLength={140}
        aria-label="Editar descrição"
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setVal(t.description); setEditing(false) } }}
      />
    )
  }
  return (
    <button className={`group/desc text-left text-sm text-ink truncate max-w-full rounded-md px-1 -mx-1 hover:bg-surface-2 ${flash ? 'flash-ok' : ''}`} onClick={() => setEditing(true)} title="Clique para editar">
      {t.description}
      <Icon name="edit" size={12} className="inline ml-2 opacity-0 group-hover/desc:opacity-60 transition-opacity" />
    </button>
  )
}


// Abre a janela de detalhe: categoria à mão, observação e regra da loja
export function CategoryChip({ t, onClick }) {
  const c = catOf(t.category)
  return (
    <button type="button" onClick={onClick} title="Escolher categoria e detalhar" aria-label={`Categoria de ${t.description}: ${c.name}. Detalhar gasto`}
      className="group/cat relative inline-flex items-center gap-2 text-[13px] text-muted hover:text-ink rounded-full pl-2.5 pr-3 h-8 hover:bg-surface-2 transition-colors">
      <span className="dot" style={{ background: c.color }} />
      <span className="truncate max-w-[140px]">{c.name}</span>
      <Icon name="edit" size={12} className="opacity-40 group-hover/cat:opacity-80 transition-opacity" />
    </button>
  )
}

function AddModal({ open, onClose, txs }) {
  const { user } = useSession()
  const { reload } = useData()
  const toast = useToast()
  const [f, setF] = useState({ date: todayISO(), time: '', description: '', value: '', kind: 'out', category: '' })
  const [err, setErr] = useState({})
  const [dupWarn, setDupWarn] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open) { setF({ date: todayISO(), time: '', description: '', value: '', kind: 'out', category: '' }); setErr({}); setDupWarn(null) } }, [open])
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setErr((x) => ({ ...x, [k]: undefined })); setDupWarn(null) }
  const cents = parseAmount(f.value)
  const submit = async (force = false) => {
    const e = {}
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) e.date = 'Escolha uma data.'
    if (f.description.trim().length < 2) e.description = 'Descreva o lançamento.'
    if (cents == null || cents === 0) e.value = 'Digite um valor, por exemplo 49,90.'
    setErr(e)
    if (Object.keys(e).length) return
    const amount = (f.kind === 'out' ? -1 : 1) * Math.abs(cents)
    const item = { date: f.date, time: f.time || null, amount, description: f.description.trim() }
    if (!force) {
      const [r] = findDuplicates([item], txs)
      if (r.dup) { setDupWarn(r.dup); return }
    }
    setBusy(true)
    try {
      await repo.addManual(user, { ...item, category: f.category || undefined })
      await reload()
      toast('Lançamento adicionado', { tone: 'success' })
      onClose()
    } catch (er) {
      toast(er.code === 'quota' ? er.message : 'Não foi possível salvar. Tente de novo.', { tone: 'danger' })
    } finally { setBusy(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title="Novo lançamento" kicker="Manual" width={540}>
      <form className="grid gap-5 mt-4" onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        <Segmented size="sm" label="Tipo" value={f.kind} onChange={(k) => setF((x) => ({ ...x, kind: k }))} options={[{ id: 'out', label: 'Saída' }, { id: 'in', label: 'Entrada' }]} />
        <Field label="Descrição" value={f.description} onChange={set('description')} error={err.description} placeholder="Ex.: Feira de domingo" data-autofocus />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Valor (R$)" inputMode="decimal" value={f.value} onChange={set('value')} error={err.value} placeholder="0,00" hint={cents ? money(Math.abs(cents)) : undefined} />
          <Field label="Data" type="date" value={f.date} onChange={set('date')} error={err.date} max={todayISO()} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Hora (opcional)" type="time" value={f.time} onChange={set('time')} />
          <Field as="select" label="Categoria" value={f.category} onChange={set('category')}>
            <option value="">Automática</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Field>
        </div>
        <AnimatePresence>
          {dupWarn && (
            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-sm">
              <p className="text-warning mb-3">Já existe um lançamento igual: “{dupWarn.match.description}” ({dateBR(dupWarn.match.date)}) — {dupWarn.reason.toLowerCase()}.</p>
              <Button type="button" variant="secondary" size="sm" onClick={() => submit(true)}>Adicionar mesmo assim</Button>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 mt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="primary" arrow loading={busy}>Adicionar</Button>
        </div>
      </form>
    </Modal>
  )
}

// Caixa de seleção (área de toque de 44px)
function Check({ checked, mixed, onChange, label }) {
  return (
    <button type="button" role="checkbox" aria-checked={mixed ? 'mixed' : checked} aria-label={label} onClick={onChange}
      className="group -m-3 p-3 grid place-items-center">
      <span className={`h-5 w-5 rounded-[6px] border grid place-items-center transition-colors ${checked || mixed ? 'bg-brand-400 border-brand-300 text-[#1a140b]' : 'border-[var(--border-strong)] group-hover:border-[rgba(255,248,236,.45)]'}`}>
        {mixed ? <span className="w-2 h-[2px] rounded-full bg-[#1a140b]" /> : <motion.span initial={false} animate={{ scale: checked ? 1 : 0 }} transition={springSoft}><Icon name="check" size={14} stroke={2.6} /></motion.span>}
      </span>
    </button>
  )
}

// Barra que aparece ao selecionar: categoria, não contar, apagar
function BulkBar({ items, onCategory, onIgnore, onDelete, onClear }) {
  const allIgnored = items.every((t) => t.ignored)
  return (
    <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: springSoft }} exit={{ y: 80, opacity: 0, transition: { duration: 0.2 } }}
      className="sticky bottom-4 z-30 mt-4 flex flex-wrap items-center gap-3 p-3 pl-5 rounded-[24px] border border-line bg-[#1b1610] shadow-[0_14px_30px_-10px_rgba(0,0,0,.6)]" role="region" aria-label="Ações para os selecionados">
      <span className="text-[14px] text-ink font-semibold mr-auto">{plural(items.length, 'selecionado', 'selecionados')}</span>
      <select className="field !min-h-[40px] !py-2 !w-auto" value="" onChange={(e) => e.target.value && onCategory(e.target.value)} aria-label="Mudar categoria dos selecionados">
        <option value="">Mudar categoria…</option>
        {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <Button size="sm" variant="secondary" onClick={() => onIgnore(!allIgnored)}>{allIgnored ? 'Voltar a contar' : 'Não contar nos totais'}</Button>
      <Button size="sm" variant="danger" icon="trash" onClick={onDelete}>Apagar</Button>
      <IconButton icon="close" size="sm" label="Limpar seleção" onClick={onClear} />
    </motion.div>
  )
}

// Abre já filtrado quando vem de outra tela: ?categoria=alimentacao&desde=2026-08-28&periodo=90 dias&mes=2026-11&loja=cafe exemplo&lojaNome=Café Exemplo
function initialFilters(route = '') {
  const q = new URLSearchParams(route.split('?')[1] || '')
  const c = q.get('categoria')
  const since = q.get('desde')
  return {
    cat: c && CATEGORIES.some((x) => x.id === c) ? c : 'all',
    kind: q.get('tipo') === 'saidas' ? 'out' : q.get('tipo') === 'entradas' ? 'in' : 'all',
    bigFirst: q.get('ordem') === 'valor',
    store: q.get('loja') ? { key: q.get('loja'), name: q.get('lojaNome') || q.get('loja') } : null,
    month: /^\d{4}-\d{2}$/.test(q.get('mes') || '') ? q.get('mes') : 'all',
    since: since && /^\d{4}-\d{2}-\d{2}$/.test(since) ? { date: since, label: q.get('periodo') || `desde ${dateBR(since)}` } : null,
  }
}

export default function Transactions({ route }) {
  const [init] = useState(() => initialFilters(route))
  const [detail, setDetail] = useState(null)
  const { txs, loading, error, reload, optimistic } = useData()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(init.cat)
  const [since, setSince] = useState(init.since)
  const [store, setStore] = useState(init.store)
  const [kind, setKind] = useState(init.kind)
  const [bigFirst, setBigFirst] = useState(init.bigFirst)
  const [month, setMonth] = useState(init.month)
  const [limit, setLimit] = useState(PAGE)
  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState(0)
  const search = useRef(null)

  useEffect(() => {
    const on = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) { e.preventDefault(); search.current?.focus() }
      if (e.key === 'n' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setAdding(true) }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  useEffect(() => setLimit(PAGE), [q, cat, kind, month, since, store, bigFirst])

  const months = useMemo(() => [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort().reverse(), [txs])
  const filtered = useMemo(() => {
    const nq = normalize(q)
    const numQ = parseAmount(q)
    const out = txs.filter((t) =>
      (cat === 'all' || t.category === cat) &&
      (kind === 'all' || (kind === 'in' ? t.amount > 0 : t.amount < 0)) &&
      (month === 'all' || t.date.startsWith(month)) &&
      (!since || t.date >= since.date) &&
      (!store || merchantKey(t.description) === store.key) &&
      (!nq || normalize(t.description).includes(nq) || (numQ != null && Math.abs(t.amount) === Math.abs(numQ))),
    )
    // "maiores primeiro": ordena pelo tamanho do valor
    return bigFirst ? [...out].sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount)) : out
  }, [txs, q, cat, kind, month, since, store, bigFirst])
  const total = filtered.reduce((a, t) => (t.ignored ? a : a + t.amount), 0)

  // ---- seleção em massa
  const [selected, setSelected] = useState(() => new Set())
  const [confirmBulk, setConfirmBulk] = useState(false)
  const selectedItems = useMemo(() => txs.filter((t) => selected.has(t.id)), [txs, selected])
  const visible = filtered.slice(0, limit)
  const allVisibleSelected = visible.length > 0 && visible.every((t) => selected.has(t.id))
  const someVisibleSelected = visible.some((t) => selected.has(t.id))
  const toggleOne = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const toggleAllVisible = () => setSelected((s) => {
    const n = new Set(s)
    if (allVisibleSelected) visible.forEach((t) => n.delete(t.id))
    else visible.forEach((t) => n.add(t.id))
    return n
  })
  const clearSel = () => setSelected(new Set())
  useEffect(() => {
    const on = (e) => { if (e.key === 'Escape' && selected.size && !document.querySelector('[role=dialog]')) clearSel() }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [selected.size])

  const bulkPatch = async (patch, msg) => {
    const before = selectedItems
    const ids = new Set(before.map((t) => t.id))
    const ok = await optimistic((list) => list.map((x) => (ids.has(x.id) ? { ...x, ...patch } : x)), () => repo.updateMany(before.map((t) => ({ ...t, ...patch }))))
    if (!ok) return
    clearSel()
    setSaved((n) => n + 1)
    toast(msg, { tone: 'success', action: { label: 'Desfazer', onClick: async () => { await repo.updateMany(before); reload() } } })
  }
  const bulkCategory = (c) => bulkPatch({ category: c }, `${plural(selectedItems.length, 'lançamento', 'lançamentos')} em ${catOf(c).name}`)
  const bulkIgnore = (ig) => bulkPatch({ ignored: ig || undefined }, ig ? `${plural(selectedItems.length, 'lançamento', 'lançamentos')} fora dos totais` : `${plural(selectedItems.length, 'lançamento voltou', 'lançamentos voltaram')} a contar`)
  const bulkDelete = async () => {
    const list = selectedItems
    const ids = new Set(list.map((t) => t.id))
    setConfirmBulk(false)
    const ok = await optimistic((l) => l.filter((x) => !ids.has(x.id)), () => repo.deleteTransactions([...ids]))
    if (!ok) return
    clearSel()
    toast(`${plural(list.length, 'lançamento apagado', 'lançamentos apagados')}`, { action: { label: 'Desfazer', onClick: async () => { await repo.restore({ transactions: list }); reload() } } })
  }

  const updateTx = (t, patch) => optimistic(
    (list) => list.map((x) => (x.id === t.id ? { ...x, ...patch } : x)),
    async () => { await repo.updateTransaction({ ...t, ...patch }); setSaved((n) => n + 1) },
  )


  const remove = async (t) => {
    const ok = await optimistic((list) => list.filter((x) => x.id !== t.id), () => repo.deleteTransactions([t.id]))
    if (ok) toast('Lançamento apagado', { action: { label: 'Desfazer', onClick: async () => { await repo.restore({ transactions: [t] }); reload() } } })
  }

  if (error) return <LoadError message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader kicker="Lançamentos · Detalhe" lines={['Tudo o que entrou', 'e tudo o que saiu.']}>
        <SavedIndicator tick={saved} />
        <Button variant="secondary" icon="plus" onClick={() => setAdding(true)} disabled={loading}>Novo lançamento</Button>
      </PageHeader>

      {loading ? (
        <div className="grid gap-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : !txs.length ? (
        <div className="panel flex flex-col items-center text-center px-6 py-16">
          <div className="mb-8"><EmptyArt /></div>
          <h2 className="t-card text-[22px] mb-3">Nenhum lançamento ainda.</h2>
          <p className="t-sec max-w-[44ch] mb-8">Eles aparecem aqui assim que você envia um extrato. Você também pode adicionar um manualmente.</p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button variant="primary" arrow onClick={() => navigate('/app/extratos?enviar=1')}>Enviar extrato</Button>
            <Button variant="secondary" icon="plus" onClick={() => setAdding(true)}>Adicionar manualmente</Button>
          </div>
        </div>
      ) : (
        <>
          {/* Filtros */}
          <div className="flex flex-col xl:flex-row gap-3 xl:items-center mb-6">
            <div className="relative flex-1 min-w-0">
              <Icon name="search" size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
              <input ref={search} className="field !pl-11 !pr-12" placeholder="Buscar por descrição ou valor" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())} aria-label="Buscar lançamentos" />
              <kbd className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] text-subtle border border-line rounded-md px-1.5 py-0.5 hidden sm:block">/</kbd>
            </div>
            <div className="grid grid-cols-2 sm:flex gap-3">
              <select className="field sm:!w-[210px]" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar por categoria">
                <option value="all">Todas as categorias</option>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="field sm:!w-[200px]" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filtrar por mês">
                <option value="all">Todos os meses</option>
                {months.map((m) => <option key={m} value={m}>{monthLabel(m, true)}</option>)}
              </select>
            </div>
            <div className="self-start xl:self-auto"><Segmented size="sm" label="Tipo" value={kind} onChange={setKind} options={[{ id: 'all', label: 'Todos' }, { id: 'in', label: 'Entradas' }, { id: 'out', label: 'Saídas' }]} /></div>
          </div>

          <div className="flex items-center justify-between mb-3 px-1 text-[13px] text-muted">
            <span className="flex flex-wrap items-center gap-3">
              {plural(filtered.length, 'lançamento', 'lançamentos')}
              {bigFirst && (
                <button type="button" onClick={() => setBigFirst(false)} aria-label="Voltar à ordem por data"
                  className="inline-flex items-center gap-2 rounded-full border border-line hover:border-[var(--border-strong)] hover:text-ink px-3 min-h-[32px] transition-colors">
                  Maiores primeiro
                  <Icon name="close" size={12} />
                </button>
              )}
              {store && (
                <button type="button" onClick={() => setStore(null)} aria-label={`Remover filtro de lugar: ${store.name}`}
                  className="inline-flex items-center gap-2 rounded-full border border-line hover:border-[var(--border-strong)] hover:text-ink px-3 min-h-[32px] transition-colors">
                  <Icon name="pin" size={12} />{store.name}
                  <Icon name="close" size={12} />
                </button>
              )}
              {since && (
                <button type="button" onClick={() => setSince(null)} aria-label={`Remover filtro de período: ${since.label}`}
                  className="inline-flex items-center gap-2 rounded-full border border-line hover:border-[var(--border-strong)] hover:text-ink px-3 min-h-[32px] transition-colors">
                  {since.label.startsWith('desde') ? since.label : `Últimos ${since.label}`}
                  <Icon name="close" size={12} />
                </button>
              )}
            </span>
            <span className="num">Soma: <b className={total >= 0 ? 'text-success' : 'text-ink'}>{signedMoney(total)}</b></span>
          </div>

          {!filtered.length ? (
            <div className="panel p-10 text-center">
              <p className="t-card mb-2">Nada encontrado.</p>
              <p className="t-sec mb-6">Tente outra palavra ou limpe os filtros.</p>
              <Button variant="secondary" onClick={() => { setQ(''); setCat('all'); setKind('all'); setMonth('all'); setSince(null); setStore(null); setBigFirst(false) }}>Limpar filtros</Button>
            </div>
          ) : (
            <div className="panel overflow-hidden">
              <div className="hidden md:grid grid-cols-[32px_88px_minmax(0,1fr)_148px_112px_40px] gap-3 items-center px-5 py-4 border-b hairline">
                <Check checked={allVisibleSelected} mixed={someVisibleSelected && !allVisibleSelected} onChange={toggleAllVisible} label="Selecionar todos os lançamentos visíveis" />
                {['Data', 'Descrição', 'Categoria', 'Valor', ''].map((h, i) => <span key={i} className={`font-display font-bold text-[11px] tracking-[0.14em] uppercase text-subtle ${i === 3 ? 'text-right' : ''}`}>{h}</span>)}
              </div>
              <ul>
                <AnimatePresence initial={false}>
                  {filtered.slice(0, limit).map((t) => {
                    const sel = selected.has(t.id)
                    return (
                    <motion.li key={t.id} layout="position" exit={{ opacity: 0, x: 60, transition: { duration: 0.25 } }} className={`grid grid-cols-[32px_minmax(0,1fr)_auto] md:grid-cols-[32px_88px_minmax(0,1fr)_148px_112px_40px] gap-x-3 gap-y-1 items-center px-5 py-3 border-b hairline last:border-0 transition-colors ${sel ? 'bg-brand-400/[.06]' : 'hover:bg-[rgba(255,248,236,.02)]'}`}>
                      <div className="row-span-3 md:row-span-1 self-start md:self-center"><Check checked={sel} onChange={() => toggleOne(t.id)} label={`Selecionar ${t.description}`} /></div>
                      <span className={`num text-[13px] text-muted order-3 md:order-none ${t.ignored ? 'opacity-60' : ''}`}>{dateBR(t.date)}{t.time && <span className="md:block text-[12px] text-subtle"><span className="md:hidden"> · </span>{t.time}</span>}</span>
                      <div className={`min-w-0 order-1 md:order-none ${t.ignored ? 'opacity-60' : ''}`}>
                        <DescEditor t={t} onSave={(description) => updateTx(t, { description })} />
                        {(t.note || t.ignored) && <p className="text-[12px] text-subtle truncate mt-1">{t.ignored && <span className="text-muted">Não conta nos totais{t.note ? ' · ' : ''}</span>}{t.note}</p>}
                      </div>
                      <div className="order-4 md:order-none justify-self-end md:justify-self-start"><CategoryChip t={t} onClick={() => setDetail(t)} /></div>
                      <span className={`num text-sm font-semibold text-right order-2 md:order-none ${t.ignored ? 'text-subtle line-through decoration-1' : t.amount > 0 ? 'text-success' : 'text-ink'}`}>{signedMoney(t.amount)}</span>
                      <div className="hidden md:block"><IconButton icon="trash" size="sm" label={`Apagar ${t.description}`} onClick={() => remove(t)} className="!bg-transparent !border-transparent hover:!bg-[rgb(var(--danger-rgb)/.12)] hover:!text-danger" /></div>
                      <button className="md:hidden order-5 col-span-2 justify-self-start text-[12px] text-subtle hover:text-danger min-h-[32px]" onClick={() => remove(t)}>Apagar</button>
                    </motion.li>
                    )
                  })}
                </AnimatePresence>
              </ul>
              {filtered.length > limit && (
                <div className="p-4 flex justify-center border-t hairline">
                  <Button variant="ghost" onClick={() => setLimit((l) => l + PAGE)}>Mostrar mais {Math.min(PAGE, filtered.length - limit)}</Button>
                </div>
              )}
            </div>
          )}
        </>
      )}
      <AnimatePresence>{selectedItems.length > 0 && <BulkBar items={selectedItems} onCategory={bulkCategory} onIgnore={bulkIgnore} onDelete={() => setConfirmBulk(true)} onClear={clearSel} />}</AnimatePresence>
      <ConfirmModal open={confirmBulk} onClose={() => setConfirmBulk(false)} onConfirm={bulkDelete} title={`Apagar ${plural(selectedItems.length, "lançamento", "lançamentos")}?`} confirmLabel="Apagar" body="Eles saem da lista, dos gráficos e das somas. Você ainda pode desfazer logo em seguida." />
      <AddModal open={adding} onClose={() => setAdding(false)} txs={txs} />
      <TxDetail tx={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
