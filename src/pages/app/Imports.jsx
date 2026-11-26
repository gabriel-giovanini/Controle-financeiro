import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import { useData, PageHeader, LoadError } from './Shell'
import * as repo from '../../lib/repo'
import { ACCEPTED, ParseError, TEMPLATE_CSV, detectFormat, hashText, parseOFX, prepareCSV, readFileText, rowsToTransactions } from '../../lib/parser'
import { findDuplicates } from '../../lib/dedupe'
import { categorize, catOf, looksLikeDate } from '../../lib/categorize'
import { takePendingFile } from '../../lib/pendingFile'
import { dateBR, money, plural, relativeDate, signedMoney } from '../../lib/format'
import { sampleFile } from '../../lib/sample'
import { Button, ConfirmModal, CountUp, Icon, IconButton, Segmented, Skeleton, Switch, useToast } from '../../components/ui'
import { spring } from '../../lib/motion'

// ---------------------------------------------------------------- Processamento
async function analyze(file, user, saved) {
  const { text, ext, name } = await readFileText(file)
  const format = detectFormat(text, ext)
  const fileHash = await hashText(text)
  if (format === 'ofx') {
    const r = parseOFX(text)
    return finish({ name, format, fileHash, items: r.items, problems: r.problems, user, saved })
  }
  const prep = prepareCSV(text)
  if (!prep.confident) return { stage: 'mapping', name, format, fileHash, prep }
  const r = rowsToTransactions(prep.rows, prep.map)
  if (!r.items.length) return { stage: 'mapping', name, format, fileHash, prep, mappingError: 'Com as colunas detectadas nenhuma linha ficou válida. Ajuste abaixo.' }
  return finish({ name, format, fileHash, items: r.items, problems: r.problems, user, saved, prep })
}

function finish({ name, format, fileHash, items, problems, user, saved, prep }) {
  if (!items.length) {
    throw new ParseError('no-valid', 'Nenhuma movimentação válida foi encontrada.', problems.length ? `Encontramos ${problems.length} linhas, mas nenhuma com data e valor legíveis. Confira se exportou o extrato (e não a fatura em PDF).` : 'Confira se o período exportado tem lançamentos.')
  }
  // Lançamentos já salvos sem nome (descrição = data) recebem o nome certo deste arquivo,
  // casando por data + valor. Não duplica e mantém observação e categoria escolhida à mão.
  const learned = user.learned || {}
  const byKey = new Map()
  for (const t of saved) {
    if (!looksLikeDate(t.description)) continue
    const k = `${t.date}|${t.amount}`
    if (!byKey.has(k)) byKey.set(k, [])
    byKey.get(k).push(t)
  }
  const repairs = []
  const rest = []
  for (const it of items) {
    const t = byKey.get(`${it.date}|${it.amount}`)?.shift()
    if (!t || looksLikeDate(it.description)) { rest.push(it); continue }
    const wasAuto = t.category === categorize(t.description, t.amount, learned)
    repairs.push({ ...t, description: it.description, ...(it.kind ? { kind: it.kind } : {}), category: wasAuto ? categorize(it.description, it.amount, learned, it.kind) : t.category })
  }
  const repairedIds = new Set(repairs.map((r) => r.id))
  const savedNow = [...saved.filter((t) => !repairedIds.has(t.id)), ...repairs]
  const classified = findDuplicates(rest, savedNow).map((it) => ({ ...it, category: categorize(it.description, it.amount, learned, it.kind), keep: !it.dup }))
  return { stage: 'review', name, format, fileHash, items: classified, problems, prep, repairs }
}

// ---------------------------------------------------------------- Animação "derretendo"
function Melting({ name }) {
  const lines = [0.92, 0.7, 0.84, 0.6, 0.78, 0.66, 0.88]
  const colors = ['var(--cat-4)', 'var(--cat-3)', 'var(--cat-7)', 'var(--cat-5)', 'var(--cat-6)', 'var(--cat-2)', 'var(--brand-300)']
  return (
    <div className="panel p-8 sm:p-12 flex flex-col items-center text-center" role="status" aria-live="polite">
      <div className="relative w-[220px] h-[200px] mb-8" aria-hidden="true">
        <div className="absolute inset-x-6 top-0 h-[150px] rounded-2xl" style={{ background: 'linear-gradient(170deg,#fbf6ea,#efe4cc)' }} />
        {lines.map((w, i) => (
          <motion.span
            key={i}
            className="absolute h-[6px] rounded-full origin-left"
            style={{ left: 42, top: 22 + i * 17, width: 136 * w }}
            animate={{
              backgroundColor: ['#cbbd9f', '#cbbd9f', colors[i], colors[i]],
              x: [0, 0, (i % 4) * 34 - 42 + 12, (i % 4) * 34 - 42 + 12],
              y: [0, 0, 170 - 22 - i * 17 - Math.floor(i / 4) * 12, 170 - 22 - i * 17 - Math.floor(i / 4) * 12],
              scaleX: [1, 1, 24 / (136 * w), 24 / (136 * w)],
              opacity: [1, 1, 1, 0],
            }}
            transition={{ duration: 2.4, times: [0, 0.2 + i * 0.04, 0.6 + i * 0.03, 1], repeat: Infinity, ease: 'easeInOut' }}
          />
        ))}
      </div>
      <p className="kicker mb-3">Lendo o extrato</p>
      <p className="t-card truncate max-w-full">{name}</p>
      <p className="t-sec mt-2">Lendo os lançamentos e separando categorias…</p>
    </div>
  )
}

// ---------------------------------------------------------------- Zona de envio
function Dropzone({ onFile, compact }) {
  const input = useRef(null)
  const [over, setOver] = useState(false)
  const depth = useRef(0)
  const pick = () => input.current?.click()
  const onDrop = (e) => {
    e.preventDefault()
    depth.current = 0
    setOver(false)
    const files = [...(e.dataTransfer?.files || [])]
    if (!files.length) return onFile(null, 'Não recebemos nenhum arquivo. Se arrastou de um site ou e-mail, salve no computador primeiro.')
    if (files.length > 1) onFile(files[0], `Você soltou ${files.length} arquivos; vamos ler um por vez, começando por “${files[0].name}”.`)
    else onFile(files[0])
  }
  return (
    <div
      id="dropzone"
      role="button"
      tabIndex={0}
      aria-label="Enviar extrato: clique ou arraste um arquivo CSV ou OFX"
      onClick={pick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), pick())}
      onDragEnter={(e) => { e.preventDefault(); depth.current++; setOver(true) }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={() => { depth.current--; if (depth.current <= 0) setOver(false) }}
      onDrop={onDrop}
      className={`relative cursor-pointer rounded-hero border border-dashed transition-colors duration-200 ${compact ? 'p-8' : 'p-10 sm:p-16'} flex flex-col items-center text-center ${over ? 'border-brand-300 bg-[rgb(var(--brand-400-rgb)/.08)]' : 'border-[var(--border-strong)] hover:border-[rgba(255,248,236,.28)] hover:bg-surface'}`}
    >
      <motion.div animate={over ? { y: -8, scale: 1.08 } : { y: 0, scale: 1 }} transition={spring} className="h-16 w-16 rounded-full grid place-items-center mb-6 text-[#1a140b]" style={{ background: 'radial-gradient(circle at 35% 30%, var(--brand-200), var(--brand-500))' }}>
        <Icon name="upload" size={24} stroke={2.2} />
      </motion.div>
      <p className="t-card text-[20px] mb-2">{over ? 'Pode soltar' : 'Arraste o extrato aqui'}</p>
      <p className="t-sec">ou <span className="text-brand-200 font-semibold">clique para escolher</span> · CSV ou OFX, até 10 MB</p>
      <input ref={input} type="file" accept={ACCEPTED} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} />
    </div>
  )
}

function downloadTemplate() {
  const blob = new Blob(['﻿' + TEMPLATE_CSV], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'modelo-extrato-aurum.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// ---------------------------------------------------------------- Mapeamento manual de colunas
function Mapping({ state, onApply, onCancel }) {
  const { prep } = state
  const [map, setMap] = useState(prep.map)
  const [mode, setMode] = useState(prep.map.amount >= 0 || (prep.map.credit < 0 && prep.map.debit < 0) ? 'single' : 'split')
  const cols = prep.header.map((h, i) => ({ i, label: h || `Coluna ${i + 1}`, sample: prep.rows.slice(0, 3).map((r) => r[i]).filter(Boolean).join(' · ') }))
  const effective = mode === 'single' ? { ...map, credit: -1, debit: -1 } : { ...map, amount: -1 }
  const preview = useMemo(() => rowsToTransactions(prep.rows.slice(0, 200), effective), [prep.rows, effective.date, effective.desc, effective.amount, effective.credit, effective.debit, effective.time]) // eslint-disable-line
  const ok = effective.date >= 0 && effective.desc >= 0 && (effective.amount >= 0 || effective.credit >= 0 || effective.debit >= 0)
  const sel = (k, label, optional) => (
    <div>
      <label className="label" htmlFor={'map-' + k}>{label}</label>
      <select id={'map-' + k} className="field" value={map[k]} onChange={(e) => setMap((m) => ({ ...m, [k]: Number(e.target.value) }))}>
        <option value={-1}>{optional ? 'Não tem' : 'Escolha a coluna'}</option>
        {cols.map((c) => <option key={c.i} value={c.i}>{c.label}{c.sample ? ` — ${c.sample.slice(0, 40)}` : ''}</option>)}
      </select>
    </div>
  )
  return (
    <div className="panel p-6 sm:p-8">
      <p className="kicker mb-3">Precisamos da sua ajuda</p>
      <h2 className="t-card text-[22px] mb-2">Quais colunas são quais?</h2>
      <p className="t-sec mb-8 max-w-[60ch]">{state.mappingError || `Não reconhecemos o formato de “${state.name}” com certeza. Aponte as colunas e veja a prévia ao vivo.`}</p>
      <div className="grid md:grid-cols-2 gap-5">
        {sel("date", "Data")}
        {sel("desc", "Descrição")}
        <div className="md:col-span-2">
          <Segmented size="sm" label="Como o valor aparece" value={mode} onChange={setMode} options={[{ id: 'single', label: 'Uma coluna de valor' }, { id: 'split', label: 'Crédito e débito separados' }]} />
        </div>
        {mode === 'single' ? sel("amount", "Valor") : (<>{sel("credit", "Crédito (entradas)", true)}{sel("debit", "Débito (saídas)", true)}</>)}
        {sel("time", "Hora (opcional)", true)}
      </div>
      <div className="mt-8">
        <p className="label">Prévia · {plural(preview.items.length, 'linha válida', 'linhas válidas')}{preview.problems.length ? ` · ${preview.problems.length} com problema` : ''}</p>
        <div className="rounded-2xl border border-line overflow-x-auto">
          <table className="tbl min-w-[520px]">
            <thead><tr><th>Data</th><th>Descrição</th><th className="r">Valor</th></tr></thead>
            <tbody>
              {preview.items.slice(0, 5).map((t, i) => (
                <tr key={i}><td className="num text-muted whitespace-nowrap">{dateBR(t.date)}{t.time ? ` ${t.time}` : ''}</td><td className="truncate max-w-[280px]">{t.description}</td><td className={`r num ${t.amount > 0 ? 'text-success' : 'text-ink'}`}>{signedMoney(t.amount)}</td></tr>
              ))}
              {!preview.items.length && <tr><td colSpan={3} className="text-muted">Nenhuma linha válida com essa combinação ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      <div className="flex flex-col-reverse sm:flex-row gap-3 justify-end mt-8">
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button variant="primary" arrow disabled={!ok || !preview.items.length} onClick={() => onApply(effective)}>Continuar</Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Revisão antes de salvar
function Review({ state, setState, onSave, onCancel, onRemap, saving, sameFile }) {
  const [tab, setTab] = useState('novas')
  const items = state.items
  const fresh = items.filter((i) => !i.dup)
  const dups = items.filter((i) => i.dup)
  const toSave = items.filter((i) => i.keep)
  const kept = dups.filter((d) => d.keep).length
  const toggle = (idx) => setState((s) => ({ ...s, items: s.items.map((it, i) => (i === idx ? { ...it, keep: !it.keep } : it)) }))
  const list = tab === 'novas' ? fresh : tab === 'duplicadas' ? dups : []
  const tabs = [
    { id: 'novas', label: `Novos · ${fresh.length}` },
    ...(dups.length ? [{ id: 'duplicadas', label: `Já salvos · ${dups.length}` }] : []),
    ...(state.problems.length ? [{ id: 'problemas', label: `Problemas · ${state.problems.length}` }] : []),
  ]
  return (
    <div className="grid gap-6">
      {sameFile && (
        <p className="text-[14px] text-muted">Esse arquivo já foi enviado {relativeDate(sameFile.createdAt)}. O que já estava salvo não será contado de novo.</p>
      )}
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          ['Novos lançamentos', fresh.length, 'var(--success)'],
          ...(dups.length ? [['Já estavam salvos', dups.length - kept, 'var(--text-subtle)']] : []),
          ...(state.problems.length ? [['Linhas com problema', state.problems.length, 'var(--danger)']] : []),
        ].map(([l, v, c]) => (
          <div key={l} className="panel p-6">
            <p className="label flex items-center gap-2"><span className="dot" style={{ background: c }} />{l}</p>
            <p className="num-xl !text-[40px]"><CountUp value={v} /></p>
          </div>
        ))}
      </div>

      <div className="panel overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border-b hairline">
          <Segmented size="sm" label="Filtrar revisão" value={tab} onChange={setTab} options={tabs} />
          <p className="text-[13px] text-muted truncate max-w-full">{state.name}</p>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="max-h-[440px] overflow-auto">
            {tab === 'problemas' ? (
              <ul>
                {state.problems.slice(0, 200).map((p, i) => (
                  <li key={i} className="px-5 py-3.5 border-b hairline text-sm flex gap-4">
                    <span className="num text-subtle w-16 shrink-0">linha {p.line}</span>
                    <span className="flex-1 min-w-0"><span className="text-danger">{p.reason}</span><span className="block text-subtle text-[12px] truncate">{p.raw}</span></span>
                  </li>
                ))}
                <li className="px-5 py-4 t-sec !text-[13px]">Essas linhas não serão salvas. Se forem importantes, adicione manualmente em Lançamentos.</li>
              </ul>
            ) : list.length === 0 ? (
              <p className="p-8 t-sec text-center">Nenhum lançamento novo — tudo já estava salvo.</p>
            ) : (
              <table className="tbl">
                <tbody>
                  {list.slice(0, 300).map((t) => {
                    const idx = items.indexOf(t)
                    return (
                      <tr key={idx} className={t.dup && !t.keep ? 'opacity-60' : ''}>
                        <td className="num text-muted whitespace-nowrap w-[1%]">{dateBR(t.date)}<span className="block text-[12px] text-subtle">{t.time || '—'}</span></td>
                        <td className="min-w-[180px]">
                          <span className="block truncate max-w-[360px]">{t.description}</span>
                          {t.dup ? (
                            <span className="text-[12px] text-subtle">Já salvo antes · {t.dup.reason.toLowerCase()}</span>
                          ) : (
                            <span className="text-[12px] text-subtle inline-flex items-center gap-1.5"><span className="dot" style={{ background: catOf(t.category).color }} />{catOf(t.category).name}</span>
                          )}
                        </td>
                        <td className={`r num font-semibold whitespace-nowrap ${t.amount > 0 ? 'text-success' : 'text-ink'}`}>{signedMoney(t.amount)}</td>
                        {t.dup && (
                          <td className="w-[1%] whitespace-nowrap">
                            <span className="flex items-center gap-3 text-[13px] text-muted">Manter <Switch checked={t.keep} onChange={() => toggle(idx)} label={`Manter ${t.description} mesmo assim`} /></span>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                  {list.length > 300 && <tr><td colSpan={4} className="text-muted text-center">e mais {list.length - 300} lançamentos</td></tr>}
                </tbody>
              </table>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
        {onRemap && <Button variant="ghost" onClick={onRemap} disabled={saving} className="sm:mr-auto">Valores errados? Ajustar colunas</Button>}
        <Button variant="ghost" onClick={onCancel} disabled={saving}>Descartar</Button>
        <Button variant="primary" arrow loading={saving} disabled={!toSave.length} onClick={() => onSave(toSave)}>
          {toSave.length ? `Salvar ${plural(toSave.length, 'lançamento', 'lançamentos')}` : 'Nada novo para salvar'}
        </Button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Página
export default function Imports({ route }) {
  const { user } = useSession()
  const { txs, imports, loading, error, reload } = useData()
  const toast = useToast()
  const [state, setState] = useState({ stage: 'idle' })
  const [saving, setSaving] = useState(false)
  const [confirmDel, setConfirmDel] = useState(null)
  const runId = useRef(0)

  useEffect(() => {
    if (route.includes('enviar=1')) setTimeout(() => document.getElementById('dropzone')?.focus(), 300)
    if (route.includes('exemplo=1')) { history.replaceState(null, '', '#/app/extratos'); handleFile(sampleFile()) }
    const pendingFile = takePendingFile()
    if (pendingFile) handleFile(pendingFile)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // grava os nomes corrigidos dos lançamentos que estavam sem nome (com desfazer)
  const applyRepairs = async (res) => {
    if (res.stage !== 'review' || !res.repairs?.length) return res
    const ids = new Set(res.repairs.map((r) => r.id))
    const before = txs.filter((t) => ids.has(t.id))
    try {
      await repo.updateMany(res.repairs)
      await reload()
      toast(`Nomes corrigidos em ${plural(res.repairs.length, 'lançamento', 'lançamentos')}`, { tone: 'success', duration: 6000, action: { label: 'Desfazer', onClick: async () => { await repo.updateMany(before); reload() } } })
    } catch (e) {
      toast(e.code === 'quota' ? e.message : 'Não foi possível corrigir os nomes agora. Tente de novo.', { tone: 'danger' })
      return res
    }
    return res.items.length ? { ...res, repairs: [] } : { stage: 'idle' }
  }

  const handleFile = async (file, note) => {
    if (!file) { toast(note, { tone: 'danger' }); return }
    if (note) toast(note)
    const id = ++runId.current
    setState({ stage: 'reading', name: file.name })
    const started = Date.now()
    try {
      const res = await analyze(file, user, txs)
      // tempo mínimo para a animação fazer sentido (sem travar: pode cancelar)
      const wait = Math.max(0, 1300 - (Date.now() - started))
      await new Promise((r) => setTimeout(r, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : wait))
      if (id !== runId.current) return
      setState(await applyRepairs(res))
    } catch (e) {
      if (id !== runId.current) return
      if (e instanceof ParseError) setState({ stage: 'error', name: file.name, title: e.title, hint: e.hint, code: e.code })
      else { console.error(e); setState({ stage: 'error', name: file.name, title: 'Algo deu errado ao ler o arquivo.', hint: 'Tente de novo. Se continuar, exporte o extrato novamente no app do banco.' }) }
    }
  }

  const applyMapping = (map) => {
    const r = rowsToTransactions(state.prep.rows, map)
    try {
      applyRepairs(finish({ name: state.name, format: state.format, fileHash: state.fileHash, items: r.items, problems: r.problems, user, saved: txs, prep: state.prep })).then(setState)
    } catch (e) {
      setState((s) => ({ ...s, mappingError: e.title }))
    }
  }

  const save = async (items) => {
    if (saving) return
    setSaving(true)
    const safety = setTimeout(() => setSaving(false), 15000)
    try {
      const dupIgnored = state.items.filter((i) => i.dup && !i.keep).length
      await repo.saveImport({ user, fileName: state.name, fileHash: state.fileHash, format: state.format, items, stats: { duplicatesIgnored: dupIgnored, problems: state.problems.length } })
      await reload()
      setState({ stage: 'idle' })
      toast(`${plural(items.length, 'lançamento salvo', 'lançamentos salvos')}${dupIgnored ? ` · ${plural(dupIgnored, 'já estava salvo', 'já estavam salvos')}` : ''}`, { tone: 'success', action: { label: 'Ver painel', onClick: () => navigate('/app/visao-geral') } })
    } catch (e) {
      toast(e.code === 'quota' ? e.message : 'Não foi possível salvar. Nada foi gravado — tente de novo.', { tone: 'danger', duration: 5000 })
    } finally {
      clearTimeout(safety)
      setSaving(false)
    }
  }

  // extratos lidos com a coluna errada (descrição virou data) — versões antigas do leitor
  const broken = useMemo(() => {
    const by = {}
    for (const t of txs) {
      const b = (by[t.importId] ||= [0, 0])
      b[1]++
      if (looksLikeDate(t.description)) b[0]++
    }
    return new Set(Object.entries(by).filter(([id, [bad, all]]) => id !== 'manual' && bad / all >= 0.5).map(([id]) => id))
  }, [txs])

  const removeImport = async (imp) => {
    try {
      const removed = await repo.deleteImport(user.id, imp.id)
      await reload()
      setConfirmDel(null)
      if (imp.resend) { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => document.getElementById('dropzone')?.focus(), 400) }
      toast(`Extrato removido · ${plural(removed.transactions.length, 'lançamento', 'lançamentos')}`, { action: { label: 'Desfazer', onClick: async () => { await repo.restore(removed); reload() } } })
    } catch {
      toast('Não foi possível remover agora. Tente de novo.', { tone: 'danger' })
    }
  }

  const cancel = () => { runId.current++; setState({ stage: 'idle' }) }
  const sameFile = state.fileHash ? imports.find((i) => i.fileHash === state.fileHash) : null

  return (
    <div>
      <PageHeader kicker="Extratos · Envio" lines={['Envie o extrato.', 'O resto é com a gente.']}>
        {state.stage === 'idle' && <Button variant="ghost" icon="download" onClick={downloadTemplate}>Baixar modelo CSV</Button>}
      </PageHeader>

      {error && <LoadError message={error} onRetry={reload} />}

      <AnimatePresence mode="wait">
        <motion.div key={state.stage} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}>
          {state.stage === 'idle' && (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8"><Dropzone onFile={handleFile} /></div>
              <div className="lg:col-span-4 panel p-6 sm:p-8 flex flex-col">
                <p className="kicker !text-subtle mb-4">Sem extrato à mão?</p>
                <p className="t-sec mb-6">Use um extrato de exemplo com quatro meses de dados fictícios para ver o painel, as categorias e as dicas funcionando.</p>
                <Button variant="secondary" arrow className="mt-auto" onClick={() => handleFile(sampleFile())}>Usar dados de exemplo</Button>
              </div>
              <div className="lg:col-span-12 grid sm:grid-cols-3 gap-6 mt-2">
                {[
                  ['Onde encontrar', 'No app ou site do banco: Extrato → Exportar/Compartilhar → CSV, OFX ou “Money/Quicken”.'],
                  ['O que lemos', 'CSV com qualquer separador, OFX/QFX, datas BR ou US, valores com R$, vírgula, ponto, D/C.'],
                  ['Períodos repetidos', 'Pode enviar extratos que se sobrepõem: o que já estava salvo não é contado duas vezes.'],
                ].map(([t, b]) => (
                  <div key={t}><p className="label">{t}</p><p className="t-sec">{b}</p></div>
                ))}
              </div>
            </div>
          )}
          {state.stage === 'reading' && (
            <div>
              <Melting name={state.name} />
              <div className="flex justify-center mt-4"><Button variant="ghost" size="sm" onClick={cancel}>Cancelar</Button></div>
            </div>
          )}
          {state.stage === 'mapping' && <Mapping state={state} onApply={applyMapping} onCancel={cancel} />}
          {state.stage === 'review' && <Review state={state} setState={setState} onSave={save} onCancel={cancel} onRemap={state.prep ? () => setState((s) => ({ ...s, stage: 'mapping', mappingError: null })) : undefined} saving={saving} sameFile={sameFile} />}
          {state.stage === 'error' && (
            <div className="panel p-8 sm:p-12 grid md:grid-cols-[1fr_auto] gap-8 items-center">
              <div>
                <p className="kicker !text-danger mb-4">Não deu para ler “{state.name}”</p>
                <h2 className="t-card text-[24px] mb-3">{state.title}</h2>
                <p className="t-body text-[var(--text-muted)]">{state.hint}</p>
              </div>
              <div className="flex flex-col gap-3">
                <Button variant="primary" arrow onClick={() => setState({ stage: 'idle' })}>Tentar outro arquivo</Button>
                <Button variant="ghost" icon="download" onClick={downloadTemplate}>Baixar modelo CSV</Button>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Histórico */}
      <section className="mt-16">
        <div className="flex items-end justify-between mb-5">
          <h2 className="t-card">Extratos enviados</h2>
          {!!imports.length && <p className="text-[13px] text-muted">{plural(imports.length, 'arquivo', 'arquivos')}</p>}
        </div>
        {loading ? (
          <div className="grid gap-3">{[0, 1].map((i) => <Skeleton key={i} className="h-[76px] !rounded-card" />)}</div>
        ) : !imports.length ? (
          <p className="t-sec">Os arquivos que você enviar aparecem aqui, com o período e quantos lançamentos entraram.</p>
        ) : (
          <ul className="panel divide-y divide-[var(--hairline)]">
            <AnimatePresence initial={false}>
              {imports.map((imp) => (
                <motion.li key={imp.id} layout exit={{ opacity: 0, x: 40 }} className="flex flex-wrap sm:flex-nowrap items-center gap-4 p-5">
                  <div className="h-11 w-11 rounded-2xl grid place-items-center bg-surface-2 text-brand-300 shrink-0"><Icon name="file" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{imp.fileName}</p>
                    <p className="text-[13px] text-muted">{imp.from ? `${dateBR(imp.from)} a ${dateBR(imp.to)}` : '—'} · enviado {relativeDate(imp.createdAt)}</p>
                    {broken.has(imp.id) && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <p className="text-[13px] text-warning">Os nomes deste extrato não foram lidos. Envie o mesmo arquivo de novo: os nomes entram nos lançamentos que já estão aqui, sem duplicar.</p>
                        <Button size="sm" variant="secondary" icon="upload" onClick={() => document.querySelector('#dropzone input[type=file]')?.click()}>Enviar de novo</Button>
                      </div>
                    )}
                  </div>
                  <div className="text-right text-[13px] tab-nums">
                    <p className="text-ink">{plural(imp.count, 'lançamento', 'lançamentos')}</p>
                    {imp.duplicatesIgnored > 0 && <p className="text-subtle">{plural(imp.duplicatesIgnored, 'já estava salvo', 'já estavam salvos')}</p>}
                  </div>
                  <IconButton icon="trash" label={`Remover ${imp.fileName}`} size="sm" onClick={() => setConfirmDel(imp)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>

      <ConfirmModal
        open={!!confirmDel}
        onClose={() => setConfirmDel(null)}
        onConfirm={() => removeImport(confirmDel)}
        title="Remover este extrato?"
        confirmLabel="Remover extrato"
        body={confirmDel && <>Os {plural(confirmDel.count, 'lançamento', 'lançamentos')} de <b className="text-ink">{confirmDel.fileName}</b> saem do painel. Você ainda pode desfazer logo em seguida.</>}
      />
    </div>
  )
}
