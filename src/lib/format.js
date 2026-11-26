// Formatação pt-BR. Valores sempre em CENTAVOS (inteiros) para evitar erro de ponto flutuante.
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brl0 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })

// Modo discreto: com ele ligado, todo valor em dinheiro aparece como "R$ •••"
let hidden = false
export const setMoneyHidden = (v) => { hidden = Boolean(v) }
export const isMoneyHidden = () => hidden
const MASK = 'R$ •••'

export const money = (cents) => (hidden ? MASK : brl.format((cents || 0) / 100))
export const money0 = (cents) => (hidden ? MASK : brl0.format(Math.round((cents || 0) / 100)))
export const moneyCompact = (cents) => (hidden ? MASK : 'R$ ' + compact.format((cents || 0) / 100))
export const signedMoney = (cents) => (cents > 0 ? '+ ' : cents < 0 ? '− ' : '') + (hidden ? MASK : brl.format(Math.abs(cents) / 100))
export const pct = (v, digits = 0) => `${(v * 100).toFixed(digits).replace('.', ',')}%`

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MONTHS_LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function dateBR(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}
export function dateShort(iso) {
  if (!iso) return '—'
  const [, m, d] = iso.split('-')
  return `${Number(d)} ${MONTHS[Number(m) - 1]}`
}
export function monthLabel(ym, long = false) {
  const [y, m] = ym.split('-')
  return long ? `${MONTHS_LONG[Number(m) - 1]} de ${y}` : `${MONTHS[Number(m) - 1]}/${y.slice(2)}`
}
export function relativeDate(ts) {
  const diff = Date.now() - ts
  const min = Math.round(diff / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  if (d < 30) return `há ${d} ${d === 1 ? 'dia' : 'dias'}`
  return new Date(ts).toLocaleDateString('pt-BR')
}
export const todayISO = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const plural = (n, one, many) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`
export const uid = (p = '') => p + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2))
