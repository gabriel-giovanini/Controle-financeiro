import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate, useSession } from '../../App'
import * as repo from '../../lib/repo'
import { planOf } from '../../lib/plans'
import { Button, Icon, IconButton, Logo, Modal, useToast } from '../../components/ui'
import { springSoft } from '../../lib/motion'
import { looksLikeDate } from '../../lib/categorize'
import { ACCEPTED } from '../../lib/parser'
import { setPendingFile } from '../../lib/pendingFile'
import { setMoneyHidden } from '../../lib/format'
import Overview from './Overview'
import Imports from './Imports'
import Transactions from './Transactions'
import Sheet from './Sheet'
import Months from './Months'
import Budget from './Budget'
import Places from './Places'
import Assistant from './Assistant'
import Plans from './Plans'
import Account from './Account'

const NAV = [
  { id: 'visao-geral', label: 'Visão geral', icon: 'home', key: '1', C: Overview },
  { id: 'mes', label: 'Mês a mês', icon: 'calendar', key: '2', C: Months },
  { id: 'orcamento', label: 'Orçamento', icon: 'target', key: '3', C: Budget },
  { id: 'extratos', label: 'Extratos', icon: 'file', key: '4', C: Imports },
  { id: 'lancamentos', label: 'Lançamentos', icon: 'list', key: '5', C: Transactions },
  { id: 'planilha', label: 'Planilha', icon: 'grid', key: '6', C: Sheet },
  { id: 'lugares', label: 'Lugares', icon: 'pin', key: '7', C: Places },
  { id: 'assistente', label: 'Assistente', icon: 'chat', key: '8', C: Assistant },
  { id: 'planos', label: 'Planos', icon: 'crown', key: '9', C: Plans },
  { id: 'conta', label: 'Conta', icon: 'user', key: '0', C: Account },
]

// ---------------------------------------------------------------- Dados do usuário
const DataCtx = (globalThis.__aurumDataCtx ||= createContext(null))
export const useData = () => useContext(DataCtx)

function DataProvider({ user, children }) {
  const [state, setState] = useState({ loading: true, error: null, txs: [], imports: [] })
  const toast = useToast()
  const reload = useCallback(async () => {
    try {
      const [txs, imports] = await Promise.all([repo.loadTransactions(user.id), repo.loadImports(user.id)])
      setState({ loading: false, error: null, txs, imports })
    } catch (e) {
      setState((s) => ({ ...s, loading: false, error: e.message || 'Falha ao carregar seus dados.' }))
    }
  }, [user.id])
  useEffect(() => { reload() }, [reload])
  useEffect(() => repo.onExternalChange(() => { reload(); }), [reload])
  const value = useMemo(() => ({
    ...state,
    reload,
    // atualização otimista: aplica na hora e confirma depois; desfaz se falhar
    optimistic: async (mutate, persist, failMsg = 'Não foi possível salvar. Tente de novo.') => {
      let snapshot
      setState((s) => { snapshot = s; return { ...s, txs: mutate(s.txs) } })
      try {
        await persist()
        return true
      } catch (e) {
        setState(snapshot)
        toast(e.code === 'quota' ? e.message : failMsg, { tone: 'danger' })
        return false
      }
    },
  }), [state, reload, toast])
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>
}

// Lançamentos sem nome (extrato lido por uma versão antiga do leitor): uma frase no
// topo com a ação que resolve. Reenviar o mesmo arquivo corrige os nomes sem duplicar.
function NamesNotice() {
  const { txs, loading } = useData()
  const input = useRef(null)
  const count = useMemo(() => txs.filter((t) => looksLikeDate(t.description)).length, [txs])
  if (loading || count < 3) return null
  return (
    <div className="gutter lg:!px-12 pt-6 max-w-[1400px]">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-6 border-b hairline">
        <p className="flex-1 text-[14px] text-[var(--text-body)] max-w-[70ch]">
          <b className="text-ink">{count} lançamentos estão sem o nome do lugar.</b> Eles vieram de um extrato lido por uma versão antiga do Aurum. Envie o mesmo arquivo de novo e os nomes entram nos lançamentos que já estão aqui, sem duplicar nada.
        </p>
        <Button variant="primary" size="sm" icon="upload" onClick={() => input.current?.click()}>Corrigir nomes</Button>
        <input ref={input} type="file" accept={ACCEPTED} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setPendingFile(f); navigate('/app/extratos') } }} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Shell
export default function Shell({ route }) {
  const { user, signOut, memoryMode } = useSession()
  const [drawer, setDrawer] = useState(false)
  const [help, setHelp] = useState(false)
  // modo discreto: esconde os valores (preferência deste navegador)
  const [discreet, setDiscreet] = useState(() => { let v = false; try { v = localStorage.getItem('aurum.discreto') === '1' } catch { /* sem storage */ } setMoneyHidden(v); return v })
  const toggleDiscreet = () => setDiscreet((v) => { const n = !v; setMoneyHidden(n); try { localStorage.setItem('aurum.discreto', n ? '1' : '0') } catch { /* ok */ } return n })
  useEffect(() => () => setMoneyHidden(false), [])
  const section = route.split('/')[2]?.split('?')[0] || 'visao-geral'
  const current = NAV.find((n) => n.id === section) || NAV[0]
  const Page = current.C

  useEffect(() => { if (!NAV.find((n) => n.id === section)) navigate('/app/visao-geral') }, [section])
  useEffect(() => { setDrawer(false) }, [section])

  // atalhos de teclado
  useEffect(() => {
    const on = (e) => {
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return
      const n = NAV.find((x) => x.key === e.key)
      if (n) { e.preventDefault(); navigate('/app/' + n.id) }
      if (e.key === '?') { e.preventDefault(); setHelp(true) }
      if (e.key === 'h' || e.key === 'H') { e.preventDefault(); toggleDiscreet() }
      if (e.key === 'u' || e.key === 'U') { e.preventDefault(); navigate('/app/extratos?enviar=1') }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const nav = (
    <nav aria-label="Menu principal" className="grid gap-1">
      {NAV.map((n) => {
        const active = n.id === current.id
        return (
          <a key={n.id} href={'#/app/' + n.id} aria-current={active ? 'page' : undefined} className={`relative flex items-center gap-3 h-11 px-4 rounded-full text-sm font-semibold transition-colors duration-200 ${active ? 'text-[#1a140b]' : 'text-muted hover:text-ink hover:bg-surface'}`}>
            {active && <motion.span layoutId="nav-pill" transition={springSoft} className="absolute inset-0 rounded-full bg-brand-100 shadow-[0_8px_20px_-8px_rgba(0,0,0,.5)]" />}
            <Icon name={n.icon} size={18} className="relative" />
            <span className="relative flex-1">{n.label}</span>
            <kbd className={`relative hidden lg:inline text-[11px] font-sans ${active ? 'text-[#1a140b]/55' : 'text-subtle'}`}>{n.key}</kbd>
          </a>
        )
      })}
    </nav>
  )

  const userCard = (
    <div className="mt-auto pt-6 border-t hairline">
      <div className="flex items-center gap-3 px-2">
        <div className="h-10 w-10 rounded-full grid place-items-center font-display font-extrabold text-[14px] text-[#1a140b]" style={{ background: 'radial-gradient(circle at 30% 30%, var(--brand-200), var(--brand-500))' }}>{user.name.slice(0, 1).toUpperCase()}</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{user.name}</p>
          <p className="text-[12px] text-subtle truncate">Plano {planOf(user.plan).name}</p>
        </div>
        <IconButton icon="logout" label="Sair" size="sm" onClick={signOut} />
      </div>
    </div>
  )

  return (
    <DataProvider user={user}>
      <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
        {/* Sidebar desktop */}
        <aside className="hidden lg:flex flex-col sticky top-0 h-screen p-5 border-r hairline overflow-y-auto">
          <a href="#/app/visao-geral" className="px-2 py-3 mb-8 rounded-lg"><Logo /></a>
          {nav}
          <button onClick={() => setHelp(true)} className="mt-6 flex items-center gap-2 px-4 h-10 text-[13px] text-subtle hover:text-ink rounded-full"><Icon name="keyboard" size={16} /> Atalhos <kbd className="ml-auto text-[11px]">?</kbd></button>
          <button onClick={toggleDiscreet} aria-pressed={discreet} className="flex items-center gap-2 px-4 h-10 text-[13px] text-subtle hover:text-ink rounded-full"><Icon name={discreet ? 'eyeOff' : 'eye'} size={16} /> {discreet ? 'Mostrar valores' : 'Esconder valores'} <kbd className="ml-auto text-[11px]">H</kbd></button>
          {userCard}
        </aside>

        {/* Topo mobile */}
        <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between h-16 gutter bg-[rgba(16,13,9,.86)] backdrop-blur-md border-b hairline">
          <a href="#/app/visao-geral" className="rounded-lg"><Logo size={26} /></a>
          <div className="flex items-center gap-2">
            <IconButton icon={discreet ? 'eyeOff' : 'eye'} label={discreet ? 'Mostrar valores' : 'Esconder valores'} onClick={toggleDiscreet} />
            <IconButton icon="menu" label="Abrir menu" onClick={() => setDrawer(true)} />
          </div>
        </header>

        {/* Gaveta mobile */}
        <AnimatePresence>
          {drawer && (
            <motion.div className="lg:hidden fixed inset-0 z-[70]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="absolute inset-0 bg-[rgba(8,6,4,.6)] backdrop-blur-[4px]" onClick={() => setDrawer(false)} />
              <motion.aside
                role="dialog"
                aria-label="Menu"
                className="absolute right-0 top-0 bottom-0 w-[86%] max-w-[340px] bg-[#16120d] border-l border-line p-5 flex flex-col"
                initial={{ x: '100%' }}
                animate={{ x: 0, transition: springSoft }}
                exit={{ x: '100%', transition: { duration: 0.25 } }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0, right: 0.6 }}
                onDragEnd={(_, i) => { if (i.offset.x > 60) setDrawer(false) }}
                style={{ touchAction: 'pan-y' }}
              >
                <div className="flex items-center justify-between mb-8">
                  <Logo size={26} />
                  <IconButton icon="close" label="Fechar menu" onClick={() => setDrawer(false)} />
                </div>
                {nav}
                {userCard}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="min-w-0">
          {memoryMode && (
            <p className="gutter lg:!px-12 pt-5 text-[13px] text-warning max-w-content">Este navegador está bloqueando o armazenamento. Tudo funciona, mas os dados somem ao fechar a aba — exporte um backup em Conta.</p>
          )}
          {current.id !== 'extratos' && <NamesNotice />}
          <AnimatePresence mode="wait">
            <motion.div key={(current.id === 'lancamentos' ? route : current.id) + (discreet ? ':d' : '')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } }} exit={{ opacity: 0, y: -8, transition: { duration: 0.18 } }} className="gutter lg:!px-12 py-8 lg:py-12 max-w-[1400px]">
              <Page route={route} />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <Modal open={help} onClose={() => setHelp(false)} title="Atalhos de teclado" kicker="Mais rápido" width={460}>
        <ul className="grid gap-1 mt-2">
          {[...NAV.map((n) => [n.key, n.label]), ['U', 'Enviar extrato'], ['/', 'Buscar lançamentos'], ['Esc', 'Fechar janelas'], ['← →', 'Trocar opções em seletores'], ['H', 'Esconder ou mostrar valores'], ['?', 'Esta lista']].map(([k, l]) => (
            <li key={l} className="flex items-center justify-between py-2.5 border-b hairline last:border-0 text-sm"><span>{l}</span><kbd className="num text-[12px] px-2.5 py-1 rounded-lg bg-surface-2 border border-line text-ink">{k}</kbd></li>
          ))}
        </ul>
      </Modal>
    </DataProvider>
  )
}

// Cabeçalho padrão das páginas internas
export function PageHeader({ kicker, lines, children }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
      <div>
        <p className="kicker mb-4">{kicker}</p>
        <h1 className="t-page">
          {lines.map((l, i) => <span key={i} className={`block ${i > 0 ? 'dim' : ''}`}>{l}</span>)}
        </h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}

export function LoadError({ message, onRetry }) {
  return (
    <div className="panel p-8">
      <p className="kicker !text-danger mb-3">Erro ao carregar</p>
      <p className="t-body mb-6">{message} Isso costuma acontecer quando o navegador limpa ou bloqueia os dados do site.</p>
      <Button variant="primary" arrow onClick={onRetry}>Tentar de novo</Button>
    </div>
  )
}
