// Planilha: data, descrição, observação, categoria e valor em células editáveis.
// Enter desce, Tab avança, Esc desfaz a célula. Última linha cria um lançamento novo.
import { useEffect, useMemo, useRef, useState } from 'react'
import { navigate, useSession } from '../../App'
import { useData, PageHeader, LoadError } from './Shell'
import { EmptyArt } from './Overview'
import { TxDetail } from './TxDetail'
import * as repo from '../../lib/repo'
import { CATEGORIES, catOf } from '../../lib/categorize'
import { parseAmount, parseDate } from '../../lib/parser'
import { dateBR, isMoneyHidden, monthLabel, money, plural, todayISO } from '../../lib/format'
import { Button, Icon, IconButton, SavedIndicator, Skeleton, useToast } from '../../components/ui'

const COLS = ['date', 'description', 'note', 'category', 'amount']
const fmtValue = (c) => (c > 0 ? '+' : '−') + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// sinal: "−"/"-" = saída, "+" = entrada; sem sinal mantém o atual (ou saída, numa linha nova)
function readValue(text, currentSign = -1) {
  const n = parseAmount(String(text).replace(/^\s*[+−-]\s*/, ''))
  if (n == null || n === 0) return null
  const s = /^\s*[−-]/.test(text) ? -1 : /^\s*\+/.test(text) ? 1 : currentSign
  return s * Math.abs(n)
}

function focusCell(row, col) {
  const el = document.querySelector(`[data-cell="${row}:${col}"]`)
  if (el) { el.focus(); if (el.select) el.select() }
}

function Cell({ row, col, value, display, onCommit, className = '', align, ...rest }) {
  const [v, setV] = useState(display ?? value ?? '')
  const [bad, setBad] = useState(false)
  useEffect(() => { setV(display ?? value ?? ''); setBad(false) }, [display, value])
  const commit = async () => {
    if (v === (display ?? value ?? '')) return true
    const ok = await onCommit(v)
    if (ok === false) { setBad(true); return false }
    setBad(false)
    return true
  }
  return (
    <input
      data-cell={`${row}:${col}`}
      className={`cell ${align === 'right' ? 'text-right num' : ''} ${className}`}
      value={v}
      aria-invalid={bad || undefined}
      onChange={(e) => { setV(e.target.value); setBad(false) }}
      onBlur={commit}
      onKeyDown={async (e) => {
        if (e.key === 'Escape') { setV(display ?? value ?? ''); setBad(false); e.currentTarget.blur() }
        if (e.key === 'Enter' || (e.key === 'ArrowDown' && !e.altKey)) { e.preventDefault(); if (await commit()) focusCell(row + 1, col) }
        if (e.key === 'ArrowUp') { e.preventDefault(); if (await commit()) focusCell(row - 1, col) }
      }}
      {...rest}
    />
  )
}

function downloadCSV(rows, label) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
  const lines = ['Data;Hora;Descrição;Observação;Categoria;Valor']
  for (const t of rows) {
    lines.push([dateBR(t.date), t.time || '', t.description, t.note || '', catOf(t.category).name, (t.amount / 100).toFixed(2).replace('.', ',')].map((x) => esc(String(x))).join(';'))
  }
  // BOM para o Excel abrir com acentos certos
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: `aurum-planilha-${label}.csv` })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Sheet() {
  const { user } = useSession()
  const { txs, loading, error, reload, optimistic } = useData()
  const toast = useToast()
  const [month, setMonth] = useState(null)
  const [saved, setSaved] = useState(0)
  const [detail, setDetail] = useState(null)
  const [draft, setDraft] = useState({ date: '', description: '', amount: '' })
  const [draftErr, setDraftErr] = useState(null)
  const adding = useRef(false)

  const months = useMemo(() => [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort().reverse(), [txs])
  const m = month ?? months[0] ?? 'all'
  const rows = useMemo(() => txs
    .filter((t) => m === 'all' || t.date.startsWith(m))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '') || (a.createdAt || 0) - (b.createdAt || 0)), [txs, m])
  const tot = rows.reduce((a, t) => { if (t.ignored) return a; if (t.amount > 0) a.in += t.amount; else a.out += t.amount; return a }, { in: 0, out: 0 })

  // data padrão da linha nova: hoje, se estiver vendo o mês atual; senão o último dia com lançamento
  const defaultDate = m === 'all' || todayISO().startsWith(m) ? todayISO() : (rows[rows.length - 1]?.date || `${m}-01`)
  const today = todayISO()

  const patch = (t, p) => optimistic(
    (list) => list.map((x) => (x.id === t.id ? { ...x, ...p } : x)),
    async () => { await repo.updateTransaction({ ...t, ...p }); setSaved((n) => n + 1) },
  )

  const commitDate = (t) => (v) => { const d = parseDate(v)?.date; if (!d || d > today) return false; return patch(t, { date: d }) }
  const commitDesc = (t) => (v) => { const s = v.trim(); if (s.length < 2) return false; return patch(t, { description: s.slice(0, 140) }) }
  const commitNote = (t) => (v) => patch(t, { note: v.trim().slice(0, 200) || undefined })
  const commitAmount = (t) => (v) => { const c = readValue(v, Math.sign(t.amount)); if (c == null) return false; return patch(t, { amount: c }) }

  const remove = async (t) => {
    const ok = await optimistic((list) => list.filter((x) => x.id !== t.id), () => repo.deleteTransactions([t.id]))
    if (ok) toast('Linha apagada', { action: { label: 'Desfazer', onClick: async () => { await repo.restore({ transactions: [t] }); reload() } } })
  }

  const addRow = async () => {
    if (adding.current) return
    const date = draft.date.trim() ? parseDate(draft.date)?.date : defaultDate
    const desc = draft.description.trim()
    const amount = readValue(draft.amount, -1)
    if (!date || date > today) return setDraftErr({ col: 0, msg: 'Data inválida. Use dd/mm/aaaa, até hoje.' })
    if (desc.length < 2) return setDraftErr({ col: 1, msg: 'Escreva uma descrição.' })
    if (amount == null) return setDraftErr({ col: 4, msg: 'Digite um valor, ex.: 45,90 (saída) ou +1.200 (entrada).' })
    adding.current = true
    try {
      await repo.addManual(user, { date, time: null, amount, description: desc })
      await reload()
      setDraft({ date: '', description: '', amount: '' })
      setDraftErr(null)
      setSaved((n) => n + 1)
      if (m !== 'all' && !date.startsWith(m)) toast(`Linha adicionada em ${monthLabel(date.slice(0, 7), true)}`, { action: { label: 'Ver mês', onClick: () => setMonth(date.slice(0, 7)) } })
      setTimeout(() => document.querySelector('[data-new]')?.focus(), 30)
    } catch (e) {
      toast(e.code === 'quota' ? e.message : 'Não foi possível adicionar. Tente de novo.', { tone: 'danger' })
    } finally { adding.current = false }
  }
  const draftKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); addRow() } }
  const setD = (k) => (e) => { setDraft((d) => ({ ...d, [k]: e.target.value })); setDraftErr(null) }

  if (error) return <LoadError message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader kicker="Planilha · Edição" lines={['Data, descrição e valor.', 'Do seu jeito.']}>
        <SavedIndicator tick={saved} />
        <Button variant="secondary" icon="download" disabled={loading || !rows.length} onClick={() => downloadCSV(rows, m === 'all' ? 'completa' : m)}>Baixar para Excel</Button>
      </PageHeader>

      {loading ? (
        <div className="grid gap-2">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <select className="field sm:!w-[240px]" value={m} onChange={(e) => setMonth(e.target.value)} aria-label="Mês da planilha" disabled={!months.length}>
              {months.map((x) => <option key={x} value={x}>{monthLabel(x, true)}</option>)}
              <option value="all">Todos os meses</option>
            </select>
            <p className="text-[13px] text-subtle">Enter desce · Tab avança · Esc desfaz · valor sem sinal = saída, com <b className="text-muted">+</b> = entrada</p>
          </div>

          <div className="panel overflow-hidden">
            <div className="overflow-auto max-h-[calc(100svh-330px)] min-h-[320px]">
              <table className="sheet min-w-[1040px]">
                <colgroup><col className="w-[48px]" /><col className="w-[124px]" /><col /><col className="w-[22%]" /><col className="w-[176px]" /><col className="w-[136px]" /><col className="w-[88px]" /></colgroup>
                <thead>
                  <tr><th className="!text-center">#</th><th>Data</th><th>Descrição</th><th>O que foi</th><th>Categoria</th><th className="!text-right">Valor</th><th aria-label="Ações" /></tr>
                </thead>
                <tbody>
                  {rows.map((t, i) => (
                    <tr key={t.id}>
                      <td className="num text-center text-[12px] text-subtle">{i + 1}</td>
                      <td><Cell row={i} col={0} display={dateBR(t.date)} onCommit={commitDate(t)} className="num" aria-label={`Data, linha ${i + 1}`} /></td>
                      <td><Cell row={i} col={1} value={t.description} onCommit={commitDesc(t)} maxLength={140} aria-label={`Descrição, linha ${i + 1}`} /></td>
                      <td><Cell row={i} col={2} value={t.note || ''} onCommit={commitNote(t)} maxLength={200} placeholder="—" className="!text-muted focus:!text-ink" aria-label={`O que foi, linha ${i + 1}`} /></td>
                      <td>
                        <select data-cell={`${i}:3`} className="cell" value={t.category} onChange={(e) => patch(t, { category: e.target.value })} aria-label={`Categoria, linha ${i + 1}`}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusCell(i + 1, 3) } }}>
                          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </td>
                      <td><Cell row={i} col={4} display={isMoneyHidden() ? "R$ •••" : fmtValue(t.amount)} readOnly={isMoneyHidden()} title={isMoneyHidden() ? "Valores escondidos: aperte H para mostrar e editar" : undefined} onCommit={commitAmount(t)} align="right" inputMode="decimal" className={`font-semibold ${t.amount > 0 ? '!text-success' : ''}`} aria-label={`Valor, linha ${i + 1}`} /></td>
                      <td>
                        <div className="flex items-center justify-center gap-1">
                          <IconButton icon="edit" size="sm" label={`Detalhar ${t.description}`} onClick={() => setDetail(t)} className="!bg-transparent !border-transparent !h-8 !w-8" />
                          <IconButton icon="trash" size="sm" label={`Apagar linha ${i + 1}`} onClick={() => remove(t)} className="!bg-transparent !border-transparent !h-8 !w-8 hover:!text-danger" />
                        </div>
                      </td>
                    </tr>
                  ))}
                  {/* linha nova */}
                  <tr className="bg-[rgba(255,248,236,.015)]">
                    <td className="text-center text-subtle"><Icon name="plus" size={14} className="inline" /></td>
                    <td><input data-cell={`${rows.length}:0`} data-new className="cell num" placeholder={dateBR(defaultDate)} value={draft.date} onChange={setD('date')} onKeyDown={draftKey} aria-invalid={draftErr?.col === 0 || undefined} aria-label="Data da nova linha" /></td>
                    <td><input data-cell={`${rows.length}:1`} className="cell" placeholder="Nova linha: descrição" value={draft.description} onChange={setD('description')} onKeyDown={draftKey} maxLength={140} aria-invalid={draftErr?.col === 1 || undefined} aria-label="Descrição da nova linha" /></td>
                    <td className="text-[12px] text-subtle px-3">categoria automática</td>
                    <td />
                    <td><input data-cell={`${rows.length}:4`} className="cell text-right num" placeholder="0,00" inputMode="decimal" value={draft.amount} onChange={setD('amount')} onKeyDown={draftKey} aria-invalid={draftErr?.col === 4 || undefined} aria-label="Valor da nova linha" /></td>
                    <td className="text-center"><Button size="sm" variant="secondary" className="!h-8 !px-3" onClick={addRow}>Adicionar</Button></td>
                  </tr>
                </tbody>
              </table>
            </div>
            {draftErr && <p role="alert" className="px-5 py-3 text-[13px] text-danger border-t hairline">{draftErr.msg}</p>}
            <div className="grid grid-cols-3 border-t hairline">
              {[['Entradas', tot.in, 'text-success'], ['Saídas', tot.out, 'text-ink'], ['Saldo', tot.in + tot.out, tot.in + tot.out >= 0 ? 'text-success' : 'text-danger']].map(([l, v, c]) => (
                <div key={l} className="px-5 py-4 border-r hairline last:border-0">
                  <p className="label !mb-1">{l}</p>
                  <p className={`num text-[17px] sm:text-[20px] font-bold ${c}`}>{money(v)}</p>
                </div>
              ))}
            </div>
          </div>

          {!txs.length && (
            <div className="flex flex-col sm:flex-row items-center gap-6 mt-8 panel p-6 sm:p-8">
              <div className="shrink-0 scale-75 -my-6"><EmptyArt /></div>
              <div className="text-center sm:text-left">
                <p className="t-card mb-2">Sua planilha está em branco.</p>
                <p className="t-sec mb-5">Digite na linha de baixo para começar, ou envie um extrato e todas as linhas aparecem aqui.</p>
                <Button variant="primary" arrow onClick={() => navigate('/app/extratos?enviar=1')}>Enviar extrato</Button>
              </div>
            </div>
          )}
          {rows.length > 0 && <p className="text-[12.5px] text-subtle mt-3 px-1">{plural(rows.length, 'linha', 'linhas')}{m !== 'all' ? ` em ${monthLabel(m, true)}` : ''}. Tudo salva sozinho ao sair da célula.</p>}
        </>
      )}
      <TxDetail tx={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
