import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform } from 'framer-motion'
import { navigate } from '../App'
import { Button, CountUp, Icon, Logo, MaskTitle, Reveal, Segmented } from '../components/ui'
import { PLANS, yearlyPrice } from '../lib/plans'
import { money } from '../lib/format'
import { spring, springSoft } from '../lib/motion'

// =========================================================================
// HERO — "O extrato que derrete"
// Toca sozinho uma vez: (1) cada linha do extrato ganha a sua
// categoria; (2) as linhas se soltam do papel e voam até sua categoria; (3) viram
// colunas de um gráfico com os totais. Para no gráfico; "Ver de novo" repete.
// =========================================================================
const STAGE_W = 520
const STAGE_H = 580
const ROW_X = 36, ROW_Y0 = 118, ROW_H = 36, ROW_GAP = 40, ROW_W = 448
const COLS = [
  { id: 'in', name: 'Entradas', color: 'var(--brand-300)' },
  { id: 'moradia', name: 'Moradia', color: 'var(--cat-4)' },
  { id: 'comida', name: 'Comida', color: 'var(--cat-3)' },
  { id: 'transp', name: 'Transporte', color: 'var(--cat-7)' },
  { id: 'assin', name: 'Assinaturas', color: 'var(--cat-5)' },
]
const COL_W = 70, COL_GAP = 22, BASE_Y = 470
const colX = (c) => ROW_X + 14 + c * (COL_W + COL_GAP)

const ROWS = [
  { d: '05/11', t: '09:00', desc: 'Salário · Empresa Exemplo', v: 620000, col: 0 },
  { d: '05/11', t: '10:12', desc: 'Aluguel · Imobiliária Exemplo', v: -185000, col: 1 },
  { d: '06/11', t: '12:31', desc: 'iFood · Restaurante Exemplo', v: -6290, col: 2 },
  { d: '06/11', t: '18:47', desc: 'Uber · Viagem', v: -2450, col: 3 },
  { d: '08/11', t: '00:01', desc: 'Netflix · Assinatura', v: -5590, col: 4 },
  { d: '09/11', t: '19:05', desc: 'Mercado Exemplo', v: -41230, col: 2 },
  { d: '10/11', t: '08:00', desc: 'Condomínio Residencial', v: -48000, col: 1 },
  { d: '11/11', t: '07:42', desc: 'Posto Combustível Exemplo', v: -21000, col: 3 },
  { d: '12/11', t: '00:01', desc: 'Spotify · Assinatura', v: -2190, col: 4 },
]
const blockH = (v) => Math.max(12, Math.sqrt(Math.abs(v) / 100) * 3.1)
// posição final de cada bloco (empilhado na coluna)
const TARGETS = (() => {
  const stack = COLS.map(() => 0)
  return ROWS.map((r) => {
    const h = blockH(r.v)
    stack[r.col] += h + 3
    return { x: colX(r.col), y: BASE_Y - stack[r.col], h }
  })
})()
const COL_TOTALS = COLS.map((_, c) => ROWS.filter((r) => r.col === c).reduce((a, r) => a + Math.abs(r.v), 0))
const fmtBR = (cents) => (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// etapa 2: cada linha ganha a categoria (quadradinho + nome), uma de cada vez
const tagAt = (i) => 0.13 + i * 0.022

function StatementRow({ row, i, p }) {
  const target = TARGETS[i]
  const y0 = ROW_Y0 + i * ROW_GAP
  const start = 0.4 + i * 0.014
  const end = start + 0.24
  const ease = (v) => 1 - Math.pow(1 - v, 3)
  const t = useTransform(p, [start, end], [0, 1], { ease })
  const x = useTransform(t, (v) => (target.x - ROW_X) * v)
  const y = useTransform(t, (v) => (target.y - y0) * v)
  const sx = useTransform(t, (v) => 1 + (COL_W / ROW_W - 1) * v)
  const sy = useTransform(t, (v) => 1 + (target.h / ROW_H - 1) * v)
  const textO = useTransform(p, [start - 0.04, start + 0.03], [1, 0])
  const colorO = useTransform(p, [start, start + 0.12], [0, 1])
  const tagO = useTransform(p, [tagAt(i), tagAt(i) + 0.03], [0, 1])
  const tagX = useTransform(tagO, [0, 1], [-6, 0])

  return (
    <motion.div className="absolute" style={{ left: ROW_X, top: y0, width: ROW_W, height: ROW_H, x, y }}>
      <motion.div className="absolute inset-0 origin-top-left rounded-[6px]" style={{ scaleX: sx, scaleY: sy, opacity: colorO, background: COLS[row.col].color }} />
      <motion.div className="absolute inset-0" style={{ opacity: textO }}>
        <RowText row={row} tag={<motion.span className="flex items-center gap-2 shrink-0 w-[92px]" style={{ opacity: tagO, x: tagX }}><span className="w-2 h-2 rounded-[2px]" style={{ background: COLS[row.col].color }} /><span className="text-[11px] text-[#7a6d58] truncate">{COLS[row.col].name}</span></motion.span>} />
      </motion.div>
    </motion.div>
  )
}

function RowText({ row, tag = null }) {
  return (
    <div className="absolute inset-0 flex items-center gap-3 px-3 text-[13px] border-b border-dashed" style={{ borderColor: 'rgba(26,20,11,.12)' }}>
      <span className="num text-[11px] text-[#7a6d58] w-10">{row.d}</span>
      <span className="num text-[11px] text-[#9a8e78] w-10 hidden sm:inline">{row.t}</span>
      <span className="flex-1 min-w-0 truncate text-[#2a2117] font-medium">{row.desc}</span>
      {tag}
      <span className={`num font-semibold ${row.v > 0 ? 'text-[#3d7a52]' : 'text-[#2a2117]'}`}>{row.v > 0 ? '+' : '−'}{fmtBR(Math.abs(row.v))}</span>
    </div>
  )
}

function ColumnLabel({ c, p }) {
  const o = useTransform(p, [0.68 + c * 0.02, 0.76 + c * 0.02], [0, 1])
  const yy = useTransform(o, [0, 1], [10, 0])
  const val = useTransform(p, [0.7, 0.86], [0, COL_TOTALS[c]], { clamp: true })
  const txt = useTransform(val, (v) => 'R$ ' + Math.round(v / 100).toLocaleString('pt-BR'))
  return (
    <motion.div className="absolute text-center" style={{ left: colX(c) - 12, top: BASE_Y + 12, width: COL_W + 24, opacity: o, y: yy }}>
      <p className="font-display font-bold text-[9.5px] tracking-[0.14em] uppercase text-muted">{COLS[c].name}</p>
      <motion.p className="num text-[13px] font-bold text-ink mt-1.5">{txt}</motion.p>
    </motion.div>
  )
}

function HeroStage({ p }) {
  const reduce = useReducedMotion()
  const paperO = useTransform(p, [0.42, 0.56], [1, 0])
  const paperS = useTransform(p, [0.42, 0.6], [1, 0.96])
  const baseO = useTransform(p, [0.6, 0.7], [0, 1])
  const headO = useTransform(p, [0.36, 0.44], [1, 0])
  const resultO = useTransform(p, [0.8, 0.9], [0, 1])
  const net = useTransform(p, [0.8, 0.95], [0, COL_TOTALS[0] - COL_TOTALS.slice(1).reduce((a, b) => a + b, 0)], { clamp: true })
  const netTxt = useTransform(net, (v) => '+ R$ ' + Math.round(v / 100).toLocaleString('pt-BR'))

  // tilt 3D seguindo o cursor (wrapper próprio — não mistura com o float CSS)
  const rx = useSpring(0, { stiffness: 120, damping: 16 })
  const ry = useSpring(0, { stiffness: 120, damping: 16 })
  const onMove = (e) => {
    if (reduce || e.pointerType !== 'mouse') return
    const r = e.currentTarget.getBoundingClientRect()
    ry.set(((e.clientX - r.left) / r.width - 0.5) * 18)
    rx.set(-((e.clientY - r.top) / r.height - 0.5) * 14)
  }
  const onLeave = () => { rx.set(0); ry.set(0) }

  return (
    <div className="relative" style={{ width: STAGE_W, height: STAGE_H, perspective: 1300 }} onPointerMove={onMove} onPointerLeave={onLeave}>
      {/* sombra no chão (anima junto com a levitação) */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-0 w-[380px] h-[34px]">
        <div className="float-shadow w-full h-full rounded-[50%]" style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,.6), transparent)' }} />
      </div>
      <div className="float-loop absolute inset-0">
        <motion.div className="absolute inset-0" style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }}>
          {/* papel */}
          <motion.div className="absolute rounded-[22px]" style={{ left: 16, top: 24, width: STAGE_W - 32, height: STAGE_H - 70, opacity: paperO, scale: paperS, background: 'linear-gradient(170deg, #fbf6ea 0%, #f1e7d2 100%)', boxShadow: '0 40px 80px -30px rgba(0,0,0,.7), inset 0 1px 0 rgba(255,255,255,.9)' }}>
            <div className="absolute inset-x-0 bottom-0 h-16 rounded-b-[22px]" style={{ background: 'repeating-linear-gradient(90deg, transparent 0 10px, rgba(26,20,11,.03) 10px 11px)' }} />
          </motion.div>
          <motion.div className="absolute flex items-start justify-between" style={{ left: ROW_X + 12, top: 50, width: ROW_W - 24, opacity: headO }}>
            <div>
              <p className="font-display font-bold text-[10px] tracking-[0.25em] uppercase text-[#8a6d3b]">Banco Exemplo · Extrato</p>
              <p className="font-display font-extrabold text-[20px] text-[#1f180f] mt-2 tracking-tight">Novembro</p>
            </div>
            <p className="text-[11px] text-[#7a6d58] text-right leading-tight mt-1">Conta 0000-0<br />dados fictícios</p>
          </motion.div>
          {ROWS.map((r, i) => <StatementRow key={i} row={r} i={i} p={p} />)}
          {/* base do gráfico */}
          <motion.div className="absolute h-px" style={{ left: ROW_X, top: BASE_Y + 2, width: ROW_W, opacity: baseO, background: 'var(--border-strong)' }} />
          {COLS.map((_, c) => <ColumnLabel key={c} c={c} p={p} />)}
          <motion.div className="absolute" style={{ left: ROW_X, top: 40, opacity: resultO }}>
            <p className="kicker !text-subtle">Sobrou em novembro</p>
            <motion.p className="num text-[44px] font-extrabold text-ink leading-none mt-3">{netTxt}</motion.p>
            <p className="t-sec !text-[13px] mt-2">{ROWS.length} lançamentos · {COLS.length - 1} categorias</p>
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}

const PHASES = [
  { kicker: 'Extrato · Clareza', lines: ['Seu extrato,', 'finalmente legível.'], body: 'Envie o arquivo do seu banco e veja cada lançamento ganhar sentido: categorias, gráficos e dicas — sem planilha.' },
  { kicker: 'Leitura · Categorias', lines: ['Cada compra', 'com sua categoria.'], body: 'Mercado, transporte, contas. O Aurum separa ao ler o arquivo, e você troca qualquer uma quando quiser.' },
  { kicker: 'Categorias · Gráfico', lines: ['Cada real', 'no seu lugar.'], body: 'Moradia, comida, transporte, assinaturas. Tudo separado sozinho, com totais que você entende em um olhar.' },
]

// A cena toca uma vez sozinha ao abrir a página e para no gráfico. "Ver de novo" repete.
const PLAY_S = 9
const PLAY_DELAY_S = 1.1

function Hero() {
  const p = useMotionValue(0)
  const [phase, setPhase] = useState(0)
  const [done, setDone] = useState(false)
  useMotionValueEvent(p, 'change', (v) => setPhase(v < 0.1 ? 0 : v < 0.4 ? 1 : 2))
  const ctrl = useRef(null)
  const play = (delay = 0) => {
    ctrl.current?.stop()
    setDone(false)
    p.set(0)
    ctrl.current = animate(p, 1, { duration: PLAY_S, ease: 'linear', delay, onComplete: () => setDone(true) })
  }
  useEffect(() => {
    play(PLAY_DELAY_S)
    return () => ctrl.current?.stop()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // escala do palco para caber em qualquer tela
  const box = useRef(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setScale(Math.max(0.5, Math.min(1, width / STAGE_W, height / STAGE_H)))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const ph = PHASES[phase]
  return (
    <section className="relative" aria-label="Como o Aurum transforma o extrato">
      <div className="relative h-[100svh] min-h-[620px] overflow-hidden">
        <div className="gutter mx-auto max-w-content h-full grid grid-cols-[minmax(0,1fr)] lg:grid-cols-12 gap-6 lg:gap-6 pt-24 pb-6 lg:pt-28 lg:pb-16 grid-rows-[auto_1fr] lg:grid-rows-1">
          <div className="lg:col-span-5 flex flex-col justify-center relative z-10">
            <AnimatePresence mode="wait">
              <motion.div key={phase} exit={{ opacity: 0, y: -16, transition: { duration: 0.25 } }}>
                <motion.p className="kicker mb-5 lg:mb-7" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.1 } }}>{ph.kicker}</motion.p>
                <MaskTitle lines={ph.lines} className="t-hero !text-[clamp(2rem,4vw,4.6rem)]" />
                <motion.p className="t-body mt-5 lg:mt-7 max-w-[46ch] hidden sm:block" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.3, duration: 0.6 } }}>{ph.body}</motion.p>
              </motion.div>
            </AnimatePresence>
            <motion.div className="flex flex-wrap gap-3 mt-6 lg:mt-10" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.7 }}>
              <Button variant="primary" arrow onClick={() => navigate('/criar-conta')}>Criar conta grátis</Button>
              <Button variant="secondary" className="hidden sm:inline-flex" onClick={() => document.getElementById('como')?.scrollIntoView({ behavior: 'smooth' })}>Como funciona</Button>
            </motion.div>
          </div>
          <div ref={box} className="lg:col-span-7 relative min-h-0 min-w-0 overflow-hidden flex items-center justify-center">
            <motion.div initial={{ opacity: 0, y: 60, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ ...spring, delay: 0.15 }}>
              <div style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
                <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                  <HeroStage p={p} />
                </div>
              </div>
            </motion.div>
            <AnimatePresence>
              {done && (
                <motion.div className="absolute bottom-0 right-0" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
                  <Button variant="ghost" size="sm" icon="undo" onClick={() => play()}>Ver de novo</Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  )
}


// =========================================================================
// Mini-demo: escolher a categoria de uma compra e, se quiser, da loja inteira
// (dados fictícios)
// =========================================================================
const DEMO_CATS = [
  { id: 'mercado', name: 'Mercado', color: 'var(--cat-6)' },
  { id: 'casa', name: 'Compras', color: 'var(--cat-1)' },
  { id: 'comida', name: 'Alimentação', color: 'var(--cat-3)' },
]
const DEMO_ROWS = [
  { id: 1, d: '12/11', v: 'R$ 89,90' },
  { id: 2, d: '03/11', v: 'R$ 41,50' },
  { id: 3, d: '28/10', v: 'R$ 132,00' },
]
function CategoryDemo() {
  const [cats, setCats] = useState({ 1: 'casa', 2: 'casa', 3: 'casa' })
  const [all, setAll] = useState(false)
  const [picked, setPicked] = useState('casa')
  const pick = (c) => {
    setPicked(c)
    setCats((x) => (all ? { 1: c, 2: c, 3: c } : { ...x, 1: c }))
  }
  const toggleAll = () => {
    const next = !all
    setAll(next)
    if (next) setCats({ 1: picked, 2: picked, 3: picked })
  }
  const cat = (id) => DEMO_CATS.find((c) => c.id === id)
  return (
    <div className="panel p-5 sm:p-6">
      <p className="label">Loja Exemplo · 3 compras</p>
      <ul className="mb-5">
        {DEMO_ROWS.map((r) => (
          <li key={r.id} className={`flex items-center gap-4 py-3 border-b hairline last:border-0 ${r.id === 1 ? '' : 'text-muted'}`}>
            <span className="num text-[12px] text-subtle w-12 shrink-0">{r.d}</span>
            <span className="flex-1 min-w-0 flex items-center gap-2 text-[13px]">
              <motion.span key={cats[r.id]} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring} className="w-2 h-2 rounded-[2px] shrink-0" style={{ background: cat(cats[r.id]).color }} />
              <span className="truncate">{cat(cats[r.id]).name}</span>
            </span>
            <span className="num text-sm font-semibold text-ink">{r.v}</span>
          </li>
        ))}
      </ul>
      <p className="text-[13px] text-muted mb-3">Compra de 12/11 é de qual categoria?</p>
      <Segmented size="sm" label="Categoria da compra" value={picked} onChange={pick} options={DEMO_CATS.map((c) => ({ id: c.id, label: c.name }))} />
      <button type="button" role="checkbox" aria-checked={all} onClick={toggleAll} className="mt-5 flex items-center gap-3 text-left text-[13.5px] text-[var(--text-body)] min-h-[44px]">
        <span className={`h-5 w-5 shrink-0 rounded-[6px] border grid place-items-center transition-colors ${all ? 'bg-brand-400 border-brand-300 text-[#1a140b]' : 'border-[var(--border-strong)]'}`}>
          <motion.span initial={false} animate={{ scale: all ? 1 : 0 }} transition={springSoft}><Icon name="check" size={14} stroke={2.6} /></motion.span>
        </span>
        <span>Todas as compras nesta loja pertencem a <b className="text-ink">{cat(picked).name}</b></span>
      </button>
    </div>
  )
}

// =========================================================================
// Faixas de texto deslizando entre o herói e o "como funciona"
// =========================================================================
function MarqueeRow({ items, reverse, light }) {
  const row = (k) => (
    <div key={k} className="flex items-center shrink-0" aria-hidden={k === 1 || undefined}>
      {items.map((t) => (
        <span key={t} className="flex items-center">
          <span className="px-6 sm:px-8 font-display font-bold uppercase tracking-[0.18em] text-[13px] sm:text-[15px] whitespace-nowrap">{t}</span>
          <span className={light ? 'text-[#1a140b]/50' : 'text-brand-400'} aria-hidden="true">✦</span>
        </span>
      ))}
    </div>
  )
  return (
    <div className={`marquee overflow-hidden py-4 sm:py-5 ${light ? 'bg-brand-200 text-[#1a140b]' : 'bg-[var(--bg)] text-[var(--text-body)] border-y border-line'}`}>
      <div className={`marquee-track ${reverse ? 'rev' : ''}`}>{row(0)}{row(1)}</div>
    </div>
  )
}

function Marquee() {
  return (
    <section className="relative overflow-hidden py-16 sm:py-20" aria-label="O que o Aurum faz">
      <div className="relative -mx-[6%] -rotate-2">
        <MarqueeRow light items={['Extrato que vira gráfico', 'Categorias sozinhas', 'Mês a mês', 'Orçamento por categoria', 'Lugares', 'Planilha editável']} />
      </div>
      <div className="relative -mx-[6%] rotate-1 mt-6">
        <MarqueeRow reverse items={['CSV e OFX', 'Qualquer banco', 'Dados no seu navegador', 'Grátis na fase de teste', 'Desfazer em tudo', 'Modo discreto']} />
      </div>
    </section>
  )
}

// =========================================================================
function Nav() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  return (
    <motion.header initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className="fixed top-0 inset-x-0 z-50">
      <div className={`gutter mx-auto max-w-content flex items-center justify-between h-[72px] transition-[background-color,border-color] duration-300 border-b ${scrolled ? 'bg-[rgba(16,13,9,.82)] backdrop-blur-md border-line' : 'border-transparent'}`}>
        <a href="#/" aria-label="Aurum — início" className="rounded-lg"><Logo /></a>
        <nav className="hidden md:flex items-center gap-1" aria-label="Seções">
          {[['como', 'Como funciona'], ['recursos', 'Recursos'], ['planos', 'Planos']].map(([id, l]) => (
            <button key={id} onClick={() => go(id)} className="btn btn-ghost btn-sm">{l}</button>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate('/entrar')}>Entrar</Button>
          <Button variant="primary" size="sm" arrow onClick={() => navigate('/criar-conta')}>Criar conta</Button>
        </div>
      </div>
    </motion.header>
  )
}

function Steps() {
  return (
    <section id="como" className="gutter mx-auto max-w-content py-24 lg:py-32 scroll-mt-20">
      <div className="grid lg:grid-cols-12 gap-12 lg:gap-6">
        <div className="lg:col-span-4">
          <Reveal><p className="kicker mb-5">Como funciona</p></Reveal>
          <MaskTitle as="h2" animateOnView className="t-page !text-[clamp(28px,3vw,44px)]" lines={['Três passos.', 'Nenhuma planilha.']} />
        </div>
        <div className="lg:col-span-7 lg:col-start-6 grid gap-16">
          {[
            ['01', 'Envie o extrato', 'Exporte em CSV ou OFX no app do seu banco e arraste para o Aurum. Lemos qualquer separador, formato de data e valor brasileiro ou americano.'],
            ['02', 'Você decide a categoria', 'Cada compra chega com uma categoria. Não era essa? Troque com um clique. Se a loja é sempre a mesma coisa, marque uma vez e as próximas já vêm certas. Experimente:'],
            ['03', 'Entenda e decida', 'Painel com fluxo do mês, categorias, maiores gastos, assinaturas recorrentes e dicas calculadas a partir dos seus números.'],
          ].map(([n, t, b], i) => (
            <Reveal key={n} delay={i * 0.05}>
              <div className="grid sm:grid-cols-[120px_1fr] gap-4 sm:gap-8">
                <span className="outline-word text-[72px] sm:text-[96px]" style={{ WebkitTextStroke: '2px rgba(216,184,120,.35)' }}>{n}</span>
                <div className="pt-2">
                  <h3 className="t-card text-[22px] mb-3">{t}</h3>
                  <p className="t-body text-[var(--text-muted)]">{b}</p>
                  {n === '02' && <div className="mt-8"><CategoryDemo /></div>}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function Features() {
  return (
    <section id="recursos" className="gutter mx-auto max-w-content py-24 lg:py-32 scroll-mt-20">
      <div className="max-w-[640px] mb-16">
        <Reveal><p className="kicker mb-5">Recursos</p></Reveal>
        <MaskTitle as="h2" animateOnView className="t-page !text-[clamp(28px,3vw,44px)]" lines={['Feito para quem quer', 'parar de adivinhar.']} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-5">
        <Reveal className="md:col-span-6 lg:col-span-7 lg:row-span-2">
          <div className="panel p-6 sm:p-8 h-full relative overflow-hidden">
            <p className="kicker !text-subtle mb-4">Painel</p>
            <h3 className="t-card text-[24px] mb-3">O mês inteiro em uma tela.</h3>
            <p className="t-sec max-w-[44ch]">Entradas, saídas, o que sobrou e para onde foi — com números que contam até o valor certo e gráficos que você pode explorar.</p>
            <MiniDash />
          </div>
        </Reveal>
        <Reveal className="md:col-span-3 lg:col-span-5" delay={0.06}>
          <div className="panel p-6 sm:p-8 h-full">
            <Icon name="sparkle" className="text-brand-300 mb-6" size={22} />
            <h3 className="t-card mb-2">Dicas a partir dos seus números</h3>
            <p className="t-sec">“Alimentação fora leva 22% dos gastos.” Nada genérico: cada dica cita o seu valor e o próximo passo.</p>
          </div>
        </Reveal>
        <Reveal className="md:col-span-3 lg:col-span-5" delay={0.12}>
          <div className="panel p-6 sm:p-8 h-full">
            <Icon name="chat" className="text-brand-300 mb-6" size={22} />
            <h3 className="t-card mb-2">Pergunte em português</h3>
            <p className="t-sec">“Quanto gastei com Uber?” O assistente responde em segundos. Nesta fase, é uma demonstração local.</p>
          </div>
        </Reveal>
        <Reveal className="md:col-span-6 lg:col-span-12" delay={0.08}>
          <div className="panel p-6 sm:p-8 grid md:grid-cols-[auto_1fr_auto] items-center gap-6">
            <Icon name="shield" className="text-brand-300" size={26} />
            <div>
              <h3 className="t-card mb-1">Fase de teste: seus dados não saem do seu navegador.</h3>
              <p className="t-sec">Tudo fica guardado localmente. Você pode exportar um backup ou apagar tudo a qualquer momento.</p>
            </div>
            <Button variant="secondary" arrow onClick={() => navigate('/criar-conta')}>Experimentar</Button>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function MiniDash() {
  const bars = [62, 48, 74, 55, 81, 66]
  return (
    <div className="mt-10 grid sm:grid-cols-[1fr_1.2fr] gap-6 items-end">
      <div>
        <p className="label">Sobrou no mês</p>
        <p className="num-xl !text-[44px]"><CountUp value={1842} format={(v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR')} /></p>
        <p className="t-sec !text-[12px] mt-2">valor ilustrativo</p>
      </div>
      <div className="flex items-end gap-2 h-[120px]">
        {bars.map((b, i) => (
          <motion.span key={i} className="flex-1 rounded-t-md origin-bottom" style={{ height: `${b}%`, background: i === bars.length - 1 ? 'linear-gradient(to top, var(--brand-600), var(--brand-300))' : 'rgba(251,247,238,.12)' }} initial={{ scaleY: 0 }} whileInView={{ scaleY: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 140, damping: 16, delay: i * 0.06 }} />
        ))}
      </div>
    </div>
  )
}

function Pricing() {
  const [period, setPeriod] = useState('mensal')
  return (
    <section id="planos" className="gutter mx-auto max-w-content py-24 lg:py-32 scroll-mt-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-14">
        <div className="max-w-[620px]">
          <Reveal><p className="kicker mb-5">Planos</p></Reveal>
          <MaskTitle as="h2" animateOnView className="t-page !text-[clamp(28px,3vw,44px)]" lines={['Na fase de teste,', 'todos são grátis.']} />
          <Reveal delay={0.1}><p className="t-body mt-5 text-[var(--text-muted)]">Escolha qualquer plano sem cartão. Os preços abaixo são provisórios e só valem quando o pagamento online for ativado.</p></Reveal>
        </div>
        <Segmented label="Período de cobrança" value={period} onChange={setPeriod} options={[{ id: 'mensal', label: 'Mensal' }, { id: 'anual', label: 'Anual −20%' }]} />
      </div>
      <div className="grid md:grid-cols-3 gap-5 items-stretch">
        {PLANS.map((p, i) => {
          const price = period === 'mensal' ? p.monthly : yearlyPrice(p.monthly) / 12
          return (
            <Reveal key={p.id} delay={i * 0.06}>
              <motion.div whileHover={{ y: -6 }} transition={springSoft} className={`relative h-full p-7 sm:p-8 flex flex-col ${p.featured ? 'rounded-hero border' : 'panel'}`} style={p.featured ? { borderColor: 'rgba(216,184,120,.35)', background: 'rgb(var(--brand-400-rgb) / .06)' } : undefined}>
                <div className="flex items-baseline justify-between mb-6">
                  <h3 className="t-card text-[22px]">{p.name}</h3>
                  {p.featured && <span className="kicker !text-[10px]">Mais escolhido</span>}
                </div>
                <p className="t-sec mb-8 min-h-[42px]">{p.tagline}</p>
                <p className="num-xl !text-[52px]">R$ 0</p>
                <p className="num text-[14px] text-muted mt-3 line-through decoration-1">
                  <CountUp value={price} format={(v) => money(Math.round(v))} duration={0.7} />/mês
                </p>
                <p className="text-[12px] text-subtle mt-1">preço provisório, após a fase de teste</p>
                <ul className="mt-8 mb-10 grid gap-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-3 text-sm"><Icon name="check" size={16} className="text-brand-300 mt-[3px] shrink-0" />{f}</li>
                  ))}
                </ul>
                <Button variant={p.featured ? 'gold' : 'secondary'} arrow className="mt-auto w-full" onClick={() => navigate('/criar-conta?plano=' + p.id)}>Começar com {p.name}</Button>
              </motion.div>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}

function Closing() {
  return (
    <section className="relative gutter mx-auto max-w-content py-32 lg:py-40 overflow-hidden">
      <span className="outline-word absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-[28vw] lg:text-[22vw] whitespace-nowrap" aria-hidden="true">AURUM</span>
      <div className="relative text-left md:text-center max-w-[760px] mx-auto">
        <MaskTitle as="h2" animateOnView className="t-hero" lines={['Seu dinheiro', 'tem uma história.']} />
        <Reveal delay={0.15}><p className="t-body mt-6 md:mx-auto">Leva dois minutos para descobrir qual é. Comece com o extrato do último mês.</p></Reveal>
        <Reveal delay={0.25}><div className="mt-10 flex md:justify-center gap-3 flex-wrap"><Button variant="primary" arrow onClick={() => navigate('/criar-conta')}>Criar conta grátis</Button><Button variant="ghost" onClick={() => navigate('/entrar')}>Já tenho conta</Button></div></Reveal>
      </div>
    </section>
  )
}

export default function Landing() {
  return (
    <div>
      <Nav />
      <main>
        <Hero />
        <Marquee />
        <Steps />
        <Features />
        <Pricing />
        <Closing />
      </main>
      <footer className="gutter mx-auto max-w-content py-12 border-t hairline flex flex-col sm:flex-row gap-6 justify-between items-start sm:items-center">
        <Logo size={24} />
        <p className="t-sec !text-[13px] max-w-[60ch]">Projeto em fase de teste. Bancos, empresas, valores e preços exibidos são fictícios ou provisórios.</p>
      </footer>
    </div>
  )
}
