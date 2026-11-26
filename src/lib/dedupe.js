// =========================================================================
// Proteção contra contar o mesmo pagamento duas vezes.
// Caso que ela resolve: a pessoa envia dois arquivos diferentes (ex.: extratos
// com períodos que se sobrepõem) e o mesmo pagamento aparece nos dois.
//
// Regras:
//   • Só compara com lançamentos JÁ SALVOS (de envios anteriores ou manuais).
//     Linhas iguais dentro do mesmo arquivo são compras diferentes e entram todas.
//   • É o mesmo pagamento quando: mesmo código do banco (FITID, no OFX), ou
//     mesmo valor + mesma data + mesmo horário (até 1 min de diferença).
//     Se algum dos dois não tem horário, exige também a descrição quase igual.
//   • Cada lançamento salvo "absorve" no máximo um recebido. Ex.: dois cafés
//     iguais no arquivo novo e um salvo → um é ignorado, o outro entra.
// =========================================================================
import { normalize } from './categorize.js'

const TIME_TOLERANCE_MIN = 1
const SIM_NO_TIME = 0.9

function bigrams(s) {
  const out = new Map()
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2)
    out.set(g, (out.get(g) || 0) + 1)
  }
  return out
}

// Coeficiente de Dice sobre bigramas (0..1)
export function similarity(a, b) {
  const x = normalize(a).replace(/\s/g, '')
  const y = normalize(b).replace(/\s/g, '')
  if (x === y) return 1
  if (x.length < 2 || y.length < 2) return 0
  const A = bigrams(x), B = bigrams(y)
  let inter = 0
  for (const [g, n] of A) inter += Math.min(n, B.get(g) || 0)
  return (2 * inter) / (x.length - 1 + y.length - 1)
}

const minutes = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null)

/** Diz se `a` e `b` são o mesmo pagamento. Devolve { reason } ou null. */
export function samePayment(a, b) {
  if (a.amount !== b.amount) return null
  if (a.fitid && b.fitid) return a.fitid === b.fitid ? { reason: 'Mesmo código de transação do banco' } : null
  if (a.date !== b.date) return null
  const ta = minutes(a.time), tb = minutes(b.time)
  if (ta != null && tb != null) return Math.abs(ta - tb) <= TIME_TOLERANCE_MIN ? { reason: 'Mesmo valor, data e horário' } : null
  return similarity(a.description, b.description) >= SIM_NO_TIME ? { reason: 'Mesmo valor, data e descrição' } : null
}

/**
 * Marca os recebidos que já estão salvos.
 * @returns {Array<{...item, dup: null | {reason, match}}>}
 */
export function findDuplicates(incoming, saved) {
  const byDay = new Map()
  for (const t of saved) {
    const k = `${t.date}|${t.amount}`
    if (!byDay.has(k)) byDay.set(k, [])
    byDay.get(k).push(t)
  }
  const byFitid = new Map(saved.filter((t) => t.fitid).map((t) => [t.fitid + '|' + t.amount, t]))
  const used = new Set()

  return incoming.map((item) => {
    let match = null, r = null
    const f = item.fitid && byFitid.get(item.fitid + '|' + item.amount)
    if (f && !used.has(f)) { match = f; r = { reason: 'Mesmo código de transação do banco' } }
    if (!match) {
      for (const c of byDay.get(`${item.date}|${item.amount}`) || []) {
        if (used.has(c)) continue
        const x = samePayment(item, c)
        if (x) { match = c; r = x; break }
      }
    }
    if (!match) return { ...item, dup: null }
    used.add(match)
    return { ...item, dup: { reason: r.reason, match } }
  })
}
