// Planos. Na fase de teste TODOS são gratuitos; os preços "depois" são PROVISÓRIOS.
export const TEST_PHASE = true

export const PLANS = [
  {
    id: 'essencial',
    name: 'Essencial',
    tagline: 'Para começar a enxergar o próprio dinheiro.',
    monthly: 1490,
    features: ['Até 3 extratos por mês', 'Categorização automática', 'Painel com gráficos', 'Histórico de extratos'],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Para quem quer decidir com números.',
    monthly: 2990,
    featured: true,
    features: ['Extratos ilimitados', 'Tudo do Essencial', 'Dicas personalizadas', 'Assistente financeiro', 'Exportação de dados'],
  },
  {
    id: 'patrimonio',
    name: 'Patrimônio',
    tagline: 'Para a família e várias contas.',
    monthly: 5490,
    features: ['Tudo do Pro', 'Várias contas e bancos', 'Até 4 pessoas', 'Metas compartilhadas'],
  },
]

export const yearlyPrice = (monthly) => Math.round(monthly * 12 * 0.8) // 20% off no anual
export const planOf = (id) => PLANS.find((p) => p.id === id) || PLANS[0]
