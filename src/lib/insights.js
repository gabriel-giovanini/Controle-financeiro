// Análises e dicas calculadas a partir dos lançamentos (tudo local).
import { catOf, merchantKey, merchantName, normalize } from './categorize.js'
import { money, money0, pct, monthLabel, dateBR } from './format.js'

export const PERIODS = [
  { id: '30d', label: '30 dias', days: 30 },
  { id: '90d', label: '90 dias', days: 90 },
  { id: '12m', label: '12 meses', days: 365 },
  { id: 'all', label: 'Tudo', days: null },
]

export function filterPeriod(txs, periodId) {
  const p = PERIODS.find((x) => x.id === periodId) || PERIODS[1]
  if (!p.days || !txs.length) return txs
  // âncora: data do lançamento mais recente (extratos antigos também funcionam)
  const last = txs.reduce((m, t) => (t.date > m ? t.date : m), txs[0].date)
  const d = new Date(last + 'T12:00:00')
  d.setDate(d.getDate() - p.days + 1)
  const from = d.toISOString().slice(0, 10)
  return txs.filter((t) => t.date >= from)
}

const isTransferLike = (t) => t.category === 'investimentos' || t.category === 'transferencias'
// lançamentos marcados "não contar nos totais" (ex.: transferência entre contas da própria pessoa)
export const counted = (txs) => txs.filter((t) => !t.ignored)

export function summary(txs) {
  txs = counted(txs)
  let income = 0, expense = 0
  for (const t of txs) {
    if (t.amount > 0) income += t.amount
    else expense += -t.amount
  }
  return { income, expense, net: income - expense, count: txs.length, savingsRate: income > 0 ? (income - expense) / income : null }
}

export function byCategory(txs) {
  txs = counted(txs)
  const map = new Map()
  for (const t of txs) {
    if (t.amount >= 0) continue
    map.set(t.category, (map.get(t.category) || 0) + -t.amount)
  }
  const total = [...map.values()].reduce((a, b) => a + b, 0)
  return [...map.entries()]
    .map(([id, value]) => ({ id, name: catOf(id).name, color: catOf(id).color, value, share: total ? value / total : 0 }))
    .sort((a, b) => b.value - a.value)
}

export function byMonth(txs, max = 12) {
  txs = counted(txs)
  const map = new Map()
  for (const t of txs) {
    const k = t.date.slice(0, 7)
    const v = map.get(k) || { month: k, income: 0, expense: 0 }
    if (t.amount > 0) v.income += t.amount
    else v.expense += -t.amount
    map.set(k, v)
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-max)
}

export function topExpenses(txs, n = 5) {
  txs = counted(txs)
  return txs.filter((t) => t.amount < 0 && !isTransferLike(t)).sort((a, b) => a.amount - b.amount).slice(0, n)
}

export function recurring(txs) {
  txs = counted(txs)
  // mesma descrição (normalizada) em 2+ meses diferentes com valor parecido
  const groups = new Map()
  for (const t of txs) {
    if (t.amount >= 0) continue
    const k = normalize(t.description).replace(/[0-9*]+/g, '').trim().slice(0, 28)
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(t)
  }
  const out = []
  for (const [, list] of groups) {
    const months = new Set(list.map((t) => t.date.slice(0, 7)))
    if (months.size < 2) continue
    const avg = list.reduce((a, t) => a + -t.amount, 0) / list.length
    const spread = Math.max(...list.map((t) => Math.abs(-t.amount - avg))) / avg
    if (spread < 0.15 && list.length <= months.size + 1) out.push({ description: list[0].description, monthly: Math.round(avg), category: list[0].category, months: months.size })
  }
  return out.sort((a, b) => b.monthly - a.monthly)
}

// ---------- Dicas ----------
export function tips(txs) {
  if (!txs.length) return []
  const out = []
  const s = summary(txs)
  const cats = byCategory(txs)
  const months = byMonth(txs)
  const rec = recurring(txs)
  const nMonths = Math.max(1, months.length)

  if (s.savingsRate != null) {
    if (s.savingsRate < 0) out.push({ id: 'neg', tone: 'danger', title: 'Saídas maiores que entradas', body: `No período você gastou ${money0(-s.net)} a mais do que recebeu. Comece cortando o que é variável: veja as categorias que mais pesaram.` })
    else if (s.savingsRate < 0.1) out.push({ id: 'low', tone: 'warning', title: `Você guardou ${pct(s.savingsRate)} do que entrou`, body: 'Uma meta saudável é 10–20%. Automatizar uma transferência no dia do salário costuma funcionar melhor que guardar “o que sobrar”.' })
    else out.push({ id: 'good', tone: 'success', title: `Boa: ${pct(s.savingsRate)} das entradas ficaram com você`, body: 'Se ainda não tem, direcione parte disso para uma reserva de emergência de 6 meses de custo fixo.' })
  }
  const food = cats.filter((c) => c.id === 'alimentacao')[0]
  if (food && food.share > 0.15) out.push({ id: 'food', tone: 'warning', title: `Alimentação fora leva ${pct(food.share)} dos gastos`, body: `São cerca de ${money0(food.value / nMonths)} por mês. Trocar dois pedidos por semana por comida de casa pode liberar uns ${money0((food.value / nMonths) * 0.3)} mensais.` })
  const subs = rec.filter((r) => r.category === 'assinaturas')
  if (subs.length) {
    const total = subs.reduce((a, r) => a + r.monthly, 0)
    out.push({ id: 'subs', tone: 'brand', title: `${subs.length} ${subs.length === 1 ? 'assinatura recorrente' : 'assinaturas recorrentes'}: ${money(total)}/mês`, body: `Isso dá ${money0(total * 12)} por ano. Revise se usa todas: ${subs.slice(0, 3).map((x) => x.description).join(', ')}.` })
  }
  const fees = cats.find((c) => c.id === 'tarifas')
  if (fees && fees.value > 0) out.push({ id: 'fees', tone: 'warning', title: `${money(fees.value)} em tarifas e juros`, body: 'Bancos digitais oferecem conta sem tarifa. Juros de cheque especial e rotativo são os mais caros do mercado, então vale quitá-los primeiro.' })
  if (months.length >= 2) {
    const [a, b] = months.slice(-2)
    if (a.expense > 0 && b.expense > a.expense * 1.15) out.push({ id: 'up', tone: 'warning', title: `Gastos de ${monthLabel(b.month)} subiram ${pct(b.expense / a.expense - 1)}`, body: `Foram ${money0(b.expense)} contra ${money0(a.expense)} no mês anterior. Veja em Lançamentos o que mudou.` })
  }
  const top = cats[0]
  if (top && !out.find((t) => t.id === 'food' && top.id === 'alimentacao')) out.push({ id: 'top', tone: 'brand', title: `${top.name} é sua maior categoria`, body: `${pct(top.share)} das saídas do período (${money0(top.value)}). Definir um teto mensal para ela é o passo de maior impacto.` })
  return out.slice(0, 5)
}

// ---------- Assistente (DEMONSTRAÇÃO, regras locais) ----------
// Para usar sua IA: substitua `answer` por uma chamada à API mantendo o retorno { text }.
export function answer(question, txs) {
  txs = counted(txs)
  const q = normalize(question)
  if (!txs.length) return { text: 'Ainda não tenho lançamentos para analisar. Envie um extrato em “Extratos” e eu respondo com base nos seus números.' }
  const s = summary(txs)
  const cats = byCategory(txs)
  const months = byMonth(txs)

  const catMatch = cats.find((c) => q.includes(normalize(c.name).split(' ')[0]))
  if (/quanto.*(gast|paguei)|gastei com|gasto com/.test(q) && catMatch) {
    return { text: `Com ${catMatch.name} foram ${money(catMatch.value)} no período analisado, ou ${pct(catMatch.share)} de todas as saídas. Média de ${money(catMatch.value / Math.max(1, months.length))} por mês.` }
  }
  if (/maior|mais caro|top/.test(q) && /gasto|compra|despesa/.test(q)) {
    const t = topExpenses(txs, 3)
    return { text: 'Seus maiores gastos foram:\n' + t.map((x, i) => `${i + 1}. ${x.description}: ${money(-x.amount)} em ${dateBR(x.date)}`).join('\n') }
  }
  if (/categoria|onde.*(dinheiro|gasto)|para onde/.test(q)) {
    return { text: 'Para onde foi o dinheiro:\n' + cats.slice(0, 5).map((c) => `• ${c.name}: ${money0(c.value)} (${pct(c.share)})`).join('\n') }
  }
  if (/assinatura|recorrent|fixo/.test(q)) {
    const r = recurring(txs)
    if (!r.length) return { text: 'Não encontrei cobranças recorrentes claras. Preciso de pelo menos dois meses de extrato para identificar.' }
    return { text: 'Cobranças que se repetem todo mês:\n' + r.slice(0, 6).map((x) => `• ${x.description}: ~${money(x.monthly)}`).join('\n') + `\n\nTotal aproximado: ${money(r.reduce((a, x) => a + x.monthly, 0))}/mês.` }
  }
  if (/econom|guardar|poupar|sobr|reserva/.test(q)) {
    const t = tips(txs).slice(0, 2)
    return { text: (s.savingsRate != null ? `Você guardou ${pct(Math.max(0, s.savingsRate))} das entradas no período. ` : '') + 'Duas ideias com base nos seus números:\n' + t.map((x) => `• ${x.title}. ${x.body}`).join('\n') }
  }
  if (/saldo|sobrou|resultado|balanco|balanço|quanto (entrou|recebi|ganhei)/.test(q)) {
    return { text: `Entraram ${money(s.income)} e saíram ${money(s.expense)}. Resultado do período: ${s.net >= 0 ? 'positivo' : 'negativo'} em ${money(Math.abs(s.net))}.` }
  }
  if (/mes|mês/.test(q) && months.length) {
    return { text: 'Mês a mês:\n' + months.slice(-6).map((m) => `• ${monthLabel(m.month, true)}: entrou ${money0(m.income)}, saiu ${money0(m.expense)}`).join('\n') }
  }
  if (/ola|oi|bom dia|boa tarde|boa noite|ajuda|o que voce/.test(q)) {
    return { text: 'Oi! Sou a demonstração do assistente do Aurum. Posso responder sobre seus gastos por categoria, maiores despesas, assinaturas, saldo do período e dar ideias para economizar.' }
  }
  return { text: 'Ainda estou em demonstração e entendo perguntas como: “quanto gastei com alimentação?”, “quais meus maiores gastos?”, “tenho assinaturas?” ou “como economizar?”. A versão com IA completa chega em breve.' }
}

// ---------- Relatório de um mês ----------
export const monthsOf = (txs) => [...new Set(txs.map((t) => t.date.slice(0, 7)))].sort()

function prevMonth(ym) {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}

/**
 * Tudo o que a página "Mês a mês" mostra sobre um mês: totais, comparação com o mês
 * anterior, gasto por dia (calendário), categorias com variação e frases de destaque.
 */
export function monthReport(txs, ym) {
  txs = counted(txs)
  const list = txs.filter((t) => t.date.startsWith(ym))
  const pm = prevMonth(ym)
  const prevList = txs.filter((t) => t.date.startsWith(pm))
  const s = summary(list)
  const ps = prevList.length ? summary(prevList) : null

  // gasto por dia
  const [y, m] = ym.split('-').map(Number)
  const nDays = new Date(y, m, 0).getDate()
  const days = Array.from({ length: nDays }, (_, i) => ({ date: `${ym}-${String(i + 1).padStart(2, '0')}`, out: 0, in: 0, txs: [] }))
  for (const t of list) {
    const d = days[Number(t.date.slice(8, 10)) - 1]
    if (!d) continue
    d.txs.push(t)
    if (t.amount < 0) d.out += -t.amount
    else d.in += t.amount
  }
  const firstWeekday = new Date(y, m - 1, 1).getDay() // 0 = domingo

  // categorias com variação sobre o mês anterior
  const prevCats = new Map(byCategory(prevList).map((c) => [c.id, c.value]))
  const cats = byCategory(list).map((c) => ({ ...c, prev: prevCats.get(c.id) || 0, diff: c.value - (prevCats.get(c.id) || 0) }))

  // destaques
  const facts = []
  const spentDays = days.filter((d) => d.out > 0)
  const priciest = spentDays.reduce((a, d) => (!a || d.out > a.out ? d : a), null)
  if (priciest) facts.push({ id: 'day', label: 'Dia mais caro', value: money0(priciest.out), text: `${dateBR(priciest.date)}, com ${priciest.txs.filter((t) => t.amount < 0).length} ${priciest.txs.filter((t) => t.amount < 0).length === 1 ? 'saída' : 'saídas'}` })
  const visits = new Map()
  for (const t of list) {
    if (t.amount >= 0 || isTransferLike(t)) continue
    const n = merchantName(t.description)
    const v = visits.get(n) || { n: 0, total: 0 }
    v.n++; v.total += -t.amount
    visits.set(n, v)
  }
  const fav = [...visits.entries()].sort((a, b) => b[1].n - a[1].n || b[1].total - a[1].total)[0]
  if (fav && fav[1].n > 1) facts.push({ id: 'place', label: 'Lugar que mais voltou', value: `${fav[1].n}×`, text: `${fav[0]}, ${money0(fav[1].total)} no total`, store: { key: merchantKey(fav[0]), name: fav[0] } })
  if (ps) {
    const up = cats.filter((c) => c.diff > 0).sort((a, b) => b.diff - a.diff)[0]
    const down = [...prevCats.entries()].map(([id, v]) => ({ id, diff: (cats.find((c) => c.id === id)?.value || 0) - v })).filter((c) => c.diff < 0).sort((a, b) => a.diff - b.diff)[0]
    if (up) facts.push({ id: 'up', label: 'Gastou mais em', value: `+${money0(up.diff)}`, text: `${up.name}, comparado a ${monthLabel(pm, true)}`, cat: up.id })
    if (down) facts.push({ id: 'down', label: 'Gastou menos em', value: `−${money0(-down.diff)}`, text: `${catOf(down.id).name}, comparado a ${monthLabel(pm, true)}`, cat: down.id })
  }
  if (spentDays.length) {
    const quiet = days.filter((d) => d.out === 0 && d.date <= (list.reduce((mx, t) => (t.date > mx ? t.date : mx), '') || d.date)).length
    facts.push({ id: 'avg', label: 'Média por dia', value: money0(s.expense / nDays), text: quiet ? `${quiet} ${quiet === 1 ? 'dia' : 'dias'} sem gastar nada` : 'gastou algo todos os dias' })
  }

  return {
    ym, prev: pm, list, s, ps, days, firstWeekday, cats, facts,
    top: topExpenses(list, 5),
    // escala do calendário pelo percentil 85: um aluguel não deixa os outros dias apagados
    maxDay: (() => { const v = days.map((d) => d.out).filter(Boolean).sort((a, b) => a - b); return Math.max(1, v[Math.floor((v.length - 1) * 0.85)] || 1) })(),
  }
}
