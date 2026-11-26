// Dados de EXEMPLO (fictícios). Gera um extrato CSV de 4 meses com
// lançamentos variados e contas fixas.
const pick = (arr, r) => arr[Math.floor(r() * arr.length)]
function rng(seed) {
  let s = seed
  return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296)
}

const FIXED = [
  [5, 'Salário Empresa Exemplo Ltda', 620000],
  [10, 'Aluguel Imobiliária Exemplo', -185000],
  [10, 'Condomínio Residencial Exemplo', -48000],
  [12, 'Energia Elétrica Exemplo', -21890],
  [15, 'Internet Fibra Exemplo', -11990],
  [8, 'Netflix Assinatura', -5590],
  [8, 'Spotify Assinatura', -2190],
  [18, 'Academia Smart Exemplo', -12990],
  [20, 'Aplicação CDB Exemplo', -50000],
  [3, 'Tarifa Cesta de Serviços', -3290],
]
const VARIABLE = [
  ['iFood *Restaurante Exemplo', 3500, 9800],
  ['Uber *Viagem', 1400, 4600],
  ['Padaria Exemplo', 900, 3200],
  ['Supermercado Exemplo', 9000, 42000],
  ['Posto Combustível Exemplo', 12000, 26000],
  ['Farmácia Exemplo', 2500, 11000],
  ['Amazon Marketplace', 4900, 28000],
  ['Cinema Exemplo', 3800, 9000],
  ['Café Exemplo', 900, 2400],
  ['Pix enviado Fulano Exemplo', 2000, 20000],
]

export function sampleCSV(monthsBack = 4) {
  const r = rng(42)
  const now = new Date()
  const rows = []
  for (let k = monthsBack - 1; k >= 0; k--) {
    const ref = new Date(now.getFullYear(), now.getMonth() - k, 1)
    const y = ref.getFullYear(), m = ref.getMonth() + 1
    const lastDay = k === 0 ? Math.max(1, now.getDate() - 1) : new Date(y, m, 0).getDate()
    for (const [d, desc, v] of FIXED) if (d <= lastDay) rows.push([y, m, d, `${String(7 + (d % 4)).padStart(2, '0')}:${String((d * 7) % 60).padStart(2, '0')}`, desc, v])
    const n = Math.round(lastDay * 1.1)
    for (let i = 0; i < n; i++) {
      const [desc, a, b] = pick(VARIABLE, r)
      const d = 1 + Math.floor(r() * lastDay)
      const hh = 8 + Math.floor(r() * 14), mm = Math.floor(r() * 60)
      rows.push([y, m, d, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, desc, -Math.round(a + r() * (b - a))])
    }
    if (r() > 0.4) rows.push([y, m, Math.min(lastDay, 22), '14:00', 'Pix recebido Freela Exemplo', 80000 + Math.round(r() * 60000)])
  }
  rows.sort((a, b) => (a[1] - b[1]) || (a[2] - b[2]) || a[3].localeCompare(b[3]))
  const fmt = (c) => (c / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const lines = ['Extrato de conta — Banco Exemplo (dados fictícios)', '', 'Data;Hora;Descrição;Valor (R$)']
  for (const [y, m, d, t, desc, v] of rows) lines.push(`${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y};${t};${desc};${fmt(v)}`)
  return lines.join('\n')
}

export function sampleFile() {
  const text = sampleCSV()
  return new File([text], 'extrato-exemplo.csv', { type: 'text/csv' })
}
