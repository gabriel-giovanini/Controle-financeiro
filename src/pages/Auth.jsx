import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { navigate, useSession } from '../App'
import * as auth from '../lib/auth'
import { planOf } from '../lib/plans'
import { Button, Field, IconButton, Logo, MaskTitle, Modal, CountUp } from '../components/ui'
import { springSoft } from '../lib/motion'

const STRENGTH = ['Muito fraca', 'Fraca', 'Razoável', 'Boa', 'Forte']
const STRENGTH_COLOR = ['var(--danger)', 'var(--danger)', 'var(--warning)', 'var(--brand-300)', 'var(--success)']

function params(route) {
  const q = route.split('?')[1] || ''
  return Object.fromEntries(new URLSearchParams(q))
}

export default function AuthPage({ mode, route }) {
  const signup = mode === 'signup'
  const { setUser, memoryMode } = useSession()
  const q = params(route)
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)
  const [caps, setCaps] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [lock, setLock] = useState(auth.lockedFor())
  const busyTimer = useRef(null)

  useEffect(() => { setErrors({}) }, [mode])
  useEffect(() => {
    if (lock <= 0) return
    const t = setInterval(() => setLock(auth.lockedFor()), 1000)
    return () => clearInterval(t)
  }, [lock])

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    if (errors[k] || errors.form) setErrors((er) => ({ ...er, [k]: undefined, form: undefined }))
  }
  const onKey = (e) => setCaps(e.getModifierState?.('CapsLock'))

  const validate = () => {
    const er = {}
    if (signup && form.name.trim().length < 2) er.name = 'Conte pra gente como podemos te chamar.'
    if (!auth.emailOk(form.email)) er.email = form.email ? 'Esse e-mail não parece válido.' : 'Digite seu e-mail.'
    if (signup && form.password.length < 8) er.password = 'Use pelo menos 8 caracteres.'
    if (!signup && !form.password) er.password = 'Digite sua senha.'
    return er
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    const er = validate()
    setErrors(er)
    if (Object.keys(er).length) {
      document.getElementById('f-' + Object.keys(er)[0])?.focus()
      return
    }
    setBusy(true)
    busyTimer.current = setTimeout(() => setBusy(false), 10000)
    try {
      let user = signup ? await auth.signUp(form) : await auth.signIn(form)
      if (signup && q.plano) user = await auth.updateUser(user.id, { plan: planOf(q.plano).id })
      setUser(user)
      navigate(q.volta && q.volta.startsWith('/app') ? q.volta : '/app/visao-geral')
    } catch (err) {
      if (err instanceof auth.AuthError) {
        setErrors({ [err.field]: err.message })
        setLock(auth.lockedFor())
      } else {
        setErrors({ form: 'Não conseguimos acessar o armazenamento do navegador. Verifique se não está em modo anônimo com bloqueio de dados e tente de novo.' })
      }
    } finally {
      clearTimeout(busyTimer.current)
      setBusy(false)
    }
  }

  const strength = auth.passwordStrength(form.password)

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Formulário */}
      <div className="gutter flex flex-col py-8 lg:py-10 lg:!pr-16">
        <div className="flex items-center justify-between">
          <a href="#/" className="rounded-lg" aria-label="Voltar ao início"><Logo /></a>
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>Voltar</Button>
        </div>
        <div className="flex-1 flex items-center">
          <div className="w-full max-w-[420px] mx-auto lg:mx-0 lg:ml-[8%] py-12">
            <AnimatePresence mode="wait">
              <motion.div key={mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                <p className="kicker mb-5">{signup ? 'Criar conta · Grátis' : 'Entrar · Bem-vindo de volta'}</p>
                <MaskTitle as="h1" className="t-page !text-[clamp(28px,3vw,40px)] mb-3" lines={signup ? ['Comece pelo', 'extrato do mês.'] : ['Seu painel', 'está esperando.']} />
                {signup && q.plano && <p className="t-sec mt-4">Plano escolhido: <b className="text-ink">{planOf(q.plano).name}</b> — grátis na fase de teste.</p>}
              </motion.div>
            </AnimatePresence>

            <form onSubmit={submit} noValidate className="mt-10 grid gap-5">
              <AnimatePresence initial={false}>
                {signup && (
                  <motion.div key="name" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }}>
                    <Field id="f-name" label="Como podemos te chamar" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} placeholder="Seu nome" />
                  </motion.div>
                )}
              </AnimatePresence>
              <Field id="f-email" label="E-mail" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="voce@email.com" />
              <div>
                <Field
                  id="f-password"
                  label="Senha"
                  type={show ? 'text' : 'password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  value={form.password}
                  onChange={set('password')}
                  onKeyUp={onKey}
                  onKeyDown={onKey}
                  error={errors.password}
                  placeholder={signup ? 'Mínimo de 8 caracteres' : '••••••••'}
                  right={<IconButton type="button" size="sm" icon={show ? 'eyeOff' : 'eye'} label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow((s) => !s)} className="!bg-transparent !border-0" />}
                />
                {caps && <p className="field-hint !text-warning">Caps Lock está ativado.</p>}
                {signup && form.password && (
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex-1 grid grid-cols-4 gap-1.5">
                      {[0, 1, 2, 3].map((i) => (
                        <motion.span key={i} className="h-1 rounded-full" animate={{ backgroundColor: i < strength ? STRENGTH_COLOR[strength] : 'rgba(255,248,236,.1)' }} transition={{ duration: 0.25 }} />
                      ))}
                    </div>
                    <span className="text-[12px] text-muted w-20 text-right">{STRENGTH[strength]}</span>
                  </div>
                )}
              </div>

              <AnimatePresence>
                {(errors.form || lock > 0) && (
                  <motion.p role="alert" className="field-error !mt-0" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    {lock > 0 ? `Muitas tentativas. Aguarde ${lock}s e tente de novo.` : errors.form}
                  </motion.p>
                )}
              </AnimatePresence>

              <Button type="submit" variant="primary" arrow loading={busy} disabled={lock > 0} className="w-full mt-2">{signup ? 'Criar minha conta' : 'Entrar'}</Button>

              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                {signup ? (
                  <span className="text-muted">Já tem conta? <a className="text-brand-200 font-semibold hover:text-brand-100 underline-offset-4 hover:underline" href="#/entrar">Entrar</a></span>
                ) : (
                  <>
                    <span className="text-muted">Novo por aqui? <a className="text-brand-200 font-semibold hover:text-brand-100 underline-offset-4 hover:underline" href="#/criar-conta">Criar conta</a></span>
                    <button type="button" className="text-muted hover:text-ink min-h-[44px]" onClick={() => setForgot(true)}>Esqueci a senha</button>
                  </>
                )}
              </div>
            </form>
            <p className="t-sec !text-[12px] mt-10 max-w-[44ch]">
              Fase de teste: sua conta fica salva apenas neste navegador.{memoryMode && ' Este navegador está bloqueando o armazenamento — os dados serão perdidos ao fechar a aba.'}
            </p>
          </div>
        </div>
      </div>

      {/* Visual */}
      <aside className="hidden lg:flex relative overflow-hidden m-3 rounded-hero items-center justify-center" style={{ background: 'radial-gradient(90% 70% at 60% 40%, rgb(var(--brand-700-rgb) / .55) 0%, rgb(var(--brand-900-rgb) / .5) 45%, rgb(var(--brand-950-rgb) / .3) 100%)' }} aria-hidden="true">
        <span className="outline-word absolute -bottom-10 -left-6 text-[16vw]">R$</span>
        <AuthVisual />
      </aside>

      <Modal open={forgot} onClose={() => setForgot(false)} title="Recuperação de senha chega em breve." kicker="Esqueci a senha" width={440}>
        <p className="t-sec text-[15px] mb-6">Ela será ativada junto com o banco de dados oficial. Na fase de teste, crie uma nova conta com outro e-mail — os dados ficam neste navegador.</p>
        <div className="flex gap-3 justify-end">
          <Button variant="ghost" onClick={() => setForgot(false)}>Fechar</Button>
          <Button variant="primary" arrow onClick={() => { setForgot(false); navigate('/criar-conta') }}>Criar nova conta</Button>
        </div>
      </Modal>
    </div>
  )
}

function AuthVisual() {
  const cats = [['Moradia', 38, 'var(--cat-4)'], ['Mercado', 21, 'var(--cat-6)'], ['Comida fora', 14, 'var(--cat-3)'], ['Transporte', 11, 'var(--cat-7)']]
  return (
    <div className="relative">
      <div className="float-loop">
        <motion.div initial={{ y: 40, scale: 0.94, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ ...springSoft, delay: 0.2 }} className="w-[360px] rounded-hero p-8 glass-dark shadow-[var(--shadow-modal)]">
          <p className="kicker !text-subtle mb-3">Exemplo · Novembro</p>
          <p className="num-xl !text-[44px]"><CountUp value={4182} format={(v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR')} /></p>
          <p className="t-sec !text-[13px] mt-2 mb-8">gastos do mês · valores ilustrativos</p>
          <div className="grid gap-4">
            {cats.map(([n, v, c], i) => (
              <div key={n}>
                <div className="flex justify-between text-[13px] mb-2"><span className="flex items-center gap-2"><span className="dot" style={{ background: c }} />{n}</span><span className="num text-muted">{v}%</span></div>
                <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden"><motion.div className="h-full rounded-full origin-left" style={{ background: c }} initial={{ scaleX: 0 }} animate={{ scaleX: v / 40 }} transition={{ duration: 1, delay: 0.5 + i * 0.08, ease: [0.22, 1, 0.36, 1] }} /></div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
      <div className="float-shadow mx-auto mt-10 w-[260px] h-6 rounded-[50%]" style={{ background: 'radial-gradient(closest-side, rgba(0,0,0,.5), transparent)' }} />
    </div>
  )
}
