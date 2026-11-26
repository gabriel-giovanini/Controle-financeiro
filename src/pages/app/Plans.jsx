import { useState } from 'react'
import { motion } from 'framer-motion'
import { useSession } from '../../App'
import { PageHeader } from './Shell'
import * as auth from '../../lib/auth'
import { PLANS, yearlyPrice } from '../../lib/plans'
import { money } from '../../lib/format'
import { Button, CountUp, Field, Icon, Segmented, useToast } from '../../components/ui'
import { springSoft } from '../../lib/motion'

export default function Plans() {
  const { user, setUser } = useSession()
  const toast = useToast()
  const [period, setPeriod] = useState('mensal')
  const [busy, setBusy] = useState(null)

  const choose = async (p) => {
    if (busy || p.id === user.plan) return
    setBusy(p.id)
    try {
      setUser(await auth.updateUser(user.id, { plan: p.id }))
      toast(`Plano ${p.name} ativado — grátis na fase de teste`, { tone: 'success' })
    } catch {
      toast('Não foi possível trocar de plano agora.', { tone: 'danger' })
    } finally { setBusy(null) }
  }

  return (
    <div>
      <PageHeader kicker="Planos · Fase de teste" lines={['Todos os planos,', 'sem custo por enquanto.']}>
        <Segmented label="Período" value={period} onChange={setPeriod} options={[{ id: 'mensal', label: 'Mensal' }, { id: 'anual', label: 'Anual −20%' }]} />
      </PageHeader>

      <div className="grid md:grid-cols-3 gap-5">
        {PLANS.map((p, i) => {
          const current = p.id === user.plan
          const price = period === 'mensal' ? p.monthly : yearlyPrice(p.monthly) / 12
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06, duration: 0.7, ease: [0.22, 1, 0.36, 1] }} className={`relative p-7 flex flex-col rounded-hero border ${current ? '' : 'bg-surface border-line'}`} style={current ? { borderColor: 'rgba(216,184,120,.4)', background: 'radial-gradient(120% 80% at 50% 0%, rgba(216,184,120,.16), rgba(216,184,120,.03) 60%, rgba(255,248,236,.02))' } : undefined}>
              {current && <motion.span layoutId="current-plan" transition={springSoft} className="absolute inset-0 rounded-hero ring-1 ring-brand-400/40 pointer-events-none" />}
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="t-card text-[22px]">{p.name}</h2>
                {current && <span className="kicker !text-[10px] flex items-center gap-2"><span className="dot bg-success" />Seu plano</span>}
              </div>
              <p className="t-sec mb-6 min-h-[42px]">{p.tagline}</p>
              <p className="num-xl !text-[44px]">R$ 0</p>
              <p className="num text-[14px] text-muted mt-2 line-through"><CountUp value={price} format={(v) => money(Math.round(v))} duration={0.7} />/mês</p>
              <p className="text-[12px] text-subtle mt-1">preço provisório</p>
              <ul className="mt-6 mb-8 grid gap-2.5">
                {p.features.map((f) => <li key={f} className="flex gap-3 text-sm"><Icon name="check" size={16} className="text-brand-300 mt-[3px] shrink-0" />{f}</li>)}
              </ul>
              <Button variant={current ? 'secondary' : p.featured ? 'gold' : 'secondary'} arrow={!current} className="mt-auto w-full" disabled={current} loading={busy === p.id} onClick={() => choose(p)}>
                {current ? 'Plano atual' : `Ativar ${p.name}`}
              </Button>
            </motion.div>
          )
        })}
      </div>

      {/* Pagamento — completo, porém desativado */}
      <section className="mt-16 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4">
          <p className="kicker mb-4">Pagamento</p>
          <h2 className="t-card text-[22px] mb-3">Forma de pagamento</h2>
          <p className="t-sec">Disponível quando o pagamento online for ativado. Até lá, nenhum dado de cartão é pedido ou guardado.</p>
        </div>
        <div className="lg:col-span-8 panel p-6 sm:p-8 opacity-45 select-none" aria-disabled="true">
          <fieldset disabled className="grid sm:grid-cols-2 gap-5">
            <div className="sm:col-span-2"><Field label="Nome no cartão" placeholder="Como impresso no cartão" /></div>
            <div className="sm:col-span-2"><Field label="Número do cartão" placeholder="•••• •••• •••• ••••" /></div>
            <Field label="Validade" placeholder="MM/AA" />
            <Field label="CVV" placeholder="•••" />
            <div className="sm:col-span-2 flex items-center justify-between gap-4 mt-2">
              <span className="text-[13px] text-muted flex items-center gap-2"><Icon name="lock" size={14} />Pix e boleto também chegam em breve.</span>
              <Button variant="primary" arrow disabled>Salvar cartão</Button>
            </div>
          </fieldset>
        </div>
      </section>
    </div>
  )
}
