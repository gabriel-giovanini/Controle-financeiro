// Janela "Detalhar gasto": escolher a categoria à mão, escrever o que foi a compra
// e, se quiser, dizer que TODAS as compras daquela loja são da mesma categoria.
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import { useData } from './Shell'
import * as repo from '../../lib/repo'
import * as auth from '../../lib/auth'
import { CATEGORIES, catOf, merchantKey, merchantName, storeRuleKey } from '../../lib/categorize'
import { dateBR, plural, signedMoney } from '../../lib/format'
import { springSoft } from '../../lib/motion'
import { Button, Icon, Modal, Switch, useToast } from '../../components/ui'

export function StoreCheck({ checked, onChange, store, category, count, total = 0 }) {
  return (
    <div>
      <button type="button" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`w-full flex items-start gap-3 text-left rounded-[14px] border p-4 transition-colors duration-200 ${checked ? 'border-brand-400/60 bg-brand-400/[.07]' : 'border-line hover:border-[var(--border-strong)] bg-surface'}`}>
        <span className={`mt-1 h-5 w-5 shrink-0 rounded-[6px] border grid place-items-center transition-colors ${checked ? 'bg-brand-400 border-brand-300 text-[#1a140b]' : 'border-[var(--border-strong)]'}`}>
          <motion.span initial={false} animate={{ scale: checked ? 1 : 0, opacity: checked ? 1 : 0 }} transition={springSoft}><Icon name="check" size={14} stroke={2.6} /></motion.span>
        </span>
        <span className="text-[14px] text-[var(--text-body)] leading-snug">
          Todas as compras em <b className="text-ink">{store}</b> pertencem a <b className="text-ink">{catOf(category).name}</b>
          <span className="block text-[12.5px] text-subtle mt-2">
            {count === 1 ? 'Muda também a outra compra dessa loja e vale para os próximos extratos.'
              : count > 1 ? `Muda também as outras ${count} compras dessa loja e vale para os próximos extratos.`
                : total > 0 ? `${total === 1 ? 'A outra compra dessa loja já é' : `As outras ${total} compras dessa loja já são`} dessa categoria. Vale também para os próximos extratos.`
                  : 'Vale para as próximas compras dessa loja que você enviar.'}
          </span>
        </span>
      </button>
    </div>
  )
}

/** Salva categoria/observação de um lançamento e (opcional) a regra da loja. Usado aqui e na página Lugares. */
export function useSaveDetail() {
  const { user, setUser } = useSession()
  const { txs, optimistic, reload } = useData()
  const toast = useToast()
  return async (t, { category, note, allStore, ignored = Boolean(t.ignored) }) => {
    const learned = user.learned || {}
    const key = storeRuleKey(t.description)
    const mk = merchantKey(t.description)
    const others = allStore ? txs.filter((x) => x.id !== t.id && merchantKey(x.description) === mk && x.category !== category) : []
    const before = [t, ...others]
    const one = { ...t, category, note: note?.trim() || undefined, ignored: ignored || undefined }
    const ok = await optimistic(
      (list) => list.map((x) => (x.id === t.id ? one : others.some((o) => o.id === x.id) ? { ...x, category } : x)),
      () => repo.updateMany([one, ...others.map((o) => ({ ...o, category }))]),
    )
    if (!ok) return false
    let next = learned
    if (allStore && learned[key] !== category) next = { ...learned, [key]: category }
    if (!allStore && learned[key]) { next = { ...learned }; delete next[key] }
    if (next !== learned) {
      try { setUser(await auth.updateUser(user.id, { learned: next })) } catch { /* regra não é crítica */ }
    }
    const store = merchantName(t.description)
    const msg = Boolean(t.ignored) !== Boolean(ignored) && !others.length ? (ignored ? 'Fora dos totais' : 'Voltou a contar nos totais') : others.length ? `${plural(others.length + 1, 'compra', 'compras')} em ${store} agora são ${catOf(category).name}` : allStore && next !== learned ? `Regra salva: ${store} → ${catOf(category).name}` : 'Gasto atualizado'
    toast(msg, {
      tone: 'success',
      action: {
        label: 'Desfazer',
        onClick: async () => {
          await repo.updateMany(before)
          if (next !== learned) { try { setUser(await auth.updateUser(user.id, { learned })) } catch { /* idem */ } }
          reload()
        },
      },
    })
    return true
  }
}

export function TxDetail({ tx, onClose }) {
  const { user } = useSession()
  const { txs } = useData()
  const save = useSaveDetail()
  const [category, setCategory] = useState('outros')
  const [note, setNote] = useState('')
  const [allStore, setAllStore] = useState(false)
  const [ignored, setIgnored] = useState(false)
  const [busy, setBusy] = useState(false)
  const t = tx
  useEffect(() => {
    if (!t) return
    setCategory(t.category)
    setNote(t.note || '')
    setIgnored(Boolean(t.ignored))
    setAllStore(Boolean((user.learned || {})[storeRuleKey(t.description)]))
  }, [t?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const sameStore = useMemo(() => {
    if (!t) return []
    const mk = merchantKey(t.description)
    return txs.filter((x) => x.id !== t.id && merchantKey(x.description) === mk)
  }, [t, txs])

  if (!t) return <Modal open={false} onClose={onClose} title="" />
  const store = merchantName(t.description)
  const toChange = sameStore.filter((x) => x.category !== category).length
  const submit = async () => {
    setBusy(true)
    const ok = await save(t, { category, note, allStore, ignored })
    setBusy(false)
    if (ok) onClose()
  }

  return (
    <Modal open={Boolean(t)} onClose={onClose} title={t.description} kicker={`${store} · ${dateBR(t.date)}${t.time ? ' · ' + t.time : ''}`} width={620}>
      <form className="grid gap-7 mt-2" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="flex items-end justify-between gap-4">
          <p className={`num text-[34px] font-extrabold leading-none ${t.amount > 0 ? 'text-success' : 'text-ink'}`}>{signedMoney(t.amount)}</p>
          {sameStore.length > 0 && (
            <button type="button" onClick={() => { onClose(); navigate(`/app/lancamentos?${new URLSearchParams({ loja: merchantKey(t.description), lojaNome: store })}`) }}
              className="text-[13px] text-muted hover:text-ink text-right min-h-[44px]">
              Ver as {sameStore.length + 1} compras em {store} ›
            </button>
          )}
        </div>

        <fieldset>
          <legend className="label">Categoria</legend>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" aria-label="Categoria">
            {CATEGORIES.map((c) => {
              const on = c.id === category
              return (
                <button key={c.id} type="button" role="radio" aria-checked={on} onClick={() => setCategory(c.id)}
                  className={`relative flex items-center gap-3 h-11 px-4 rounded-full text-[13.5px] font-medium text-left transition-colors ${on ? 'text-[#1a140b]' : 'text-muted hover:text-ink hover:bg-surface-2'}`}>
                  {on && <motion.span layoutId="detail-cat" transition={springSoft} className="absolute inset-0 rounded-full bg-brand-100" />}
                  <span className="relative dot shrink-0" style={{ background: c.color }} />
                  <span className="relative truncate">{c.name}</span>
                </button>
              )
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="tx-note" className="label">O que foi essa compra? <span className="normal-case tracking-normal font-sans font-normal">(opcional)</span></label>
          <textarea id="tx-note" className="field !min-h-[88px] resize-y" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: panela, toalhas e um chocolate" />
          <p className="field-hint">{note.length}/200</p>
        </div>

        <StoreCheck checked={allStore} onChange={setAllStore} store={store} category={category} count={toChange} total={sameStore.length} />

        <AnimatePresence initial={false}>
          {!allStore && (user.learned || {})[storeRuleKey(t.description)] && (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-[13px] text-muted -mt-3">
              Ao salvar, {store} deixa de ter categoria fixa. As outras compras não mudam.
            </motion.p>
          )}
        </AnimatePresence>

        <div className="flex items-start justify-between gap-4 -mt-2">
          <div>
            <p className="text-[14px] text-[var(--text-body)]">Não contar nos totais</p>
            <p className="text-[12.5px] text-subtle mt-1 max-w-[46ch]">Para transferências entre as suas próprias contas, aplicações ou reembolsos. Continua na lista, mas fica fora de gráficos, somas e orçamento.</p>
          </div>
          <Switch checked={ignored} onChange={setIgnored} label="Não contar nos totais" />
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3">
          <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit" variant="primary" arrow loading={busy}>Salvar</Button>
        </div>
      </form>
    </Modal>
  )
}
