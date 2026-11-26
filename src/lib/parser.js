// =========================================================================
// Leitura de extratos: CSV (qualquer separador/formato BR ou US), OFX/QFX.
// Cada erro possível vira uma mensagem humana + uma saída (ParseError.code).
// =========================================================================

export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const ACCEPTED = '.csv,.ofx,.qfx,.txt,text/csv,application/x-ofx'

export class ParseError extends Error {
  constructor(code, title, hint) {
    super(title)
    this.code = code
    this.title = title
    this.hint = hint
  }
}

// ---------- Arquivo -> texto ----------
export async function readFileText(file) {
  if (!file) throw new ParseError('no-file', 'Nenhum arquivo foi recebido.', 'Arraste o arquivo de novo ou clique para escolher.')
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (file.size === 0) throw new ParseError('empty', 'Esse arquivo está vazio.', 'Baixe o extrato de novo no app do seu banco e tente outra vez.')
  if (file.size > MAX_FILE_BYTES) throw new ParseError('too-big', 'Arquivo grande demais (máximo 10 MB).', 'Exporte um período menor — por exemplo, um mês por vez.')
  if (ext === 'pdf') throw new ParseError('pdf', 'A leitura de PDF chega em breve.', 'Enquanto isso, no app do seu banco procure “Exportar extrato” e escolha CSV ou OFX — quase todos oferecem.')
  if (['xls', 'xlsx', 'ods', 'numbers'].includes(ext)) throw new ParseError('sheet', 'Planilhas do Excel chegam em breve.', 'Abra a planilha e use “Salvar como → CSV”. Depois envie aqui.')
  if (/^(png|jpe?g|heic|webp|gif)$/.test(ext)) throw new ParseError('image', 'Isso parece uma imagem.', 'Ainda não lemos fotos de extrato. Exporte em CSV ou OFX no app do banco.')

  let buf
  try {
    buf = await file.arrayBuffer()
  } catch {
    throw new ParseError('read', 'Não conseguimos abrir esse arquivo.', 'Ele pode estar sendo usado por outro programa ou ter sido movido. Tente escolher de novo.')
  }
  const bytes = new Uint8Array(buf)
  if (looksBinary(bytes)) throw new ParseError('binary', 'Esse arquivo não é um extrato em texto.', 'Envie um arquivo .csv ou .ofx exportado pelo seu banco.')

  let text
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // Bancos brasileiros costumam exportar em Windows-1252 / Latin-1
    text = new TextDecoder('windows-1252').decode(bytes)
  }
  text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  if (!text.trim()) throw new ParseError('empty', 'Esse arquivo está vazio.', 'Baixe o extrato de novo no app do seu banco.')
  return { text, ext, name: file.name, size: file.size }
}

function looksBinary(bytes) {
  const n = Math.min(bytes.length, 2048)
  let zeros = 0
  for (let i = 0; i < n; i++) if (bytes[i] === 0) zeros++
  // %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return true
  // ZIP (xlsx)
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return true
  return zeros > n * 0.05
}

// ---------- Detecção de formato ----------
export function detectFormat(text, ext) {
  if (ext === 'ofx' || ext === 'qfx' || /<OFX>|OFXHEADER|<STMTTRN>/i.test(text.slice(0, 5000))) return 'ofx'
  return 'csv'
}

// ---------- Valores ----------
export function parseAmount(raw) {
  if (raw == null) return null
  let s = String(raw).trim()
  if (!s) return null
  let neg = false
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  if (/\s*[Dd]$/.test(s) && !/[Cc]$/.test(s)) { neg = true; s = s.replace(/\s*[Dd]$/, '') }
  s = s.replace(/\s*[Cc]$/, '')
  s = s.replace(/R\$|BRL|US\$|\$|\s| /gi, '')
  if (s.startsWith('-') || s.startsWith('−') || s.endsWith('-')) { neg = true }
  s = s.replace(/^[+\-−]|-$/g, '')
  if (!/^[\d.,]+$/.test(s)) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  let normalized
  if (lastComma > -1 && lastDot > -1) {
    // o separador que aparece por último é o decimal
    normalized = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '')
  } else if (lastComma > -1) {
    const decimals = s.length - lastComma - 1
    normalized = (s.match(/,/g).length === 1 && decimals <= 2) ? s.replace(',', '.') : s.replace(/,/g, '')
  } else if (lastDot > -1) {
    const decimals = s.length - lastDot - 1
    normalized = (s.match(/\./g).length === 1 && decimals <= 2) ? s : s.replace(/\./g, '')
  } else normalized = s
  const v = Number(normalized)
  if (!Number.isFinite(v)) return null
  const cents = Math.round(v * 100)
  if (Math.abs(cents) > 100_000_000_00) return null // > 100 milhões: quase certamente coluna errada
  return neg ? -cents : cents
}

// ---------- Datas ----------
const thisYear = new Date().getFullYear()
export function parseDate(raw, fallbackYear = thisYear) {
  if (raw == null) return null
  const s = String(raw).trim()
  if (!s) return null
  let y, m, d, time = null
  let mt
  if ((mt = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) {
    ;[, y, m, d] = mt
    if (mt[4]) time = `${mt[4].padStart(2, '0')}:${mt[5]}`
  } else if ((mt = s.match(/^(\d{2})(\d{2})(\d{4})$/)) && Number(mt[1] + mt[2]) < 1990) {
    // DDMMAAAA compacto (ex.: 05112026)
    ;[, d, m, y] = mt
  } else if ((mt = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[ ,T]+(\d{1,2})[:h](\d{2})(?::(\d{2}))?)?/))) {
    ;[, d, m, y] = mt
    if (y.length === 2) y = String(2000 + Number(y))
    if (mt[4]) time = `${mt[4].padStart(2, '0')}:${mt[5]}`
  } else if ((mt = s.match(/^(\d{1,2})[/.-](\d{1,2})$/))) {
    ;[, d, m] = mt
    y = String(fallbackYear)
  } else if ((mt = s.match(/^(\d{4})(\d{2})(\d{2})(?:(\d{2})(\d{2}))?/))) {
    ;[, y, m, d] = mt
    if (mt[4]) time = `${mt[4]}:${mt[5]}`
  } else return null
  const Y = Number(y), M = Number(m), D = Number(d)
  // Formato americano (mm/dd) quando o "mês" passa de 12
  let mm = M, dd = D
  if (M > 12 && D <= 12) { mm = D; dd = M }
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || Y < 1990 || Y > thisYear + 1) return null
  const dt = new Date(Y, mm - 1, dd)
  if (dt.getMonth() !== mm - 1) return null // 31/02
  if (time === '00:00') time = null // muitos bancos usam 00:00 quando não há horário
  return { date: `${Y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, time }
}

export function parseTime(raw) {
  const m = String(raw || '').match(/(\d{1,2})[:h](\d{2})/)
  if (!m) return null
  const h = Number(m[1]), mi = Number(m[2])
  if (h > 23 || mi > 59) return null
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

// ---------- CSV ----------
function detectDelimiter(lines) {
  const cands = [';', ',', '\t', '|']
  let best = ',', bestScore = -1
  for (const c of cands) {
    const counts = lines.slice(0, 30).map((l) => splitCSVLine(l, c).length).filter((n) => n > 1)
    if (!counts.length) continue
    const mode = counts.sort((a, b) => counts.filter((x) => x === b).length - counts.filter((x) => x === a).length)[0]
    const score = counts.filter((n) => n === mode).length * Math.min(mode, 8)
    if (score > bestScore) { bestScore = score; best = c }
  }
  return best
}

export function splitCSVLine(line, delim) {
  const out = []
  let cur = '', q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (q) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++ } else q = false
      } else cur += ch
    } else if (ch === '"') q = true
    else if (ch === delim) { out.push(cur.trim()); cur = '' }
    else cur += ch
  }
  out.push(cur.trim())
  return out
}

function csvRows(text, delim) {
  // junta linhas quebradas dentro de aspas
  const rows = []
  let buf = ''
  for (const line of text.split('\n')) {
    buf = buf ? buf + ' ' + line : line
    if ((buf.match(/"/g) || []).length % 2 === 1) continue
    if (buf.trim()) rows.push(splitCSVLine(buf, delim))
    buf = ''
  }
  if (buf.trim()) rows.push(splitCSVLine(buf, delim))
  return rows
}

const H = {
  date: /^(data|date|dt|dia)(\b|[ _-]|$)|data (da |do )?(transa|lanc|mov|compra)|data$/,
  time: /^(hora|horario|time)/,
  // descrição "de verdade" (nome do lugar/pessoa) tem prioridade sobre o histórico (tipo da operação)
  desc: /descri|estabelec|favorecido|beneficiario|destinatario|nome|memo|title|titulo|detalhe|identifica|payee/,
  kind: /histor|^lancamento$|operacao|transacao/,
  amount: /^(valor|amount|quantia|montante|vlr|value)(\b|$| \(?r\$\)?| em r\$)|valor (r\$|lanc|da trans)/,
  credit: /credito|entrada|^cr[eé]d|^in$/,
  debit: /debito|saida|^d[eé]b|^out$/,
  type: /^(tipo|d\/c|dc|natureza|type)$/,
  balance: /saldo|balance/,
}
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()

export function guessMapping(header, sample) {
  const h = header.map(norm)
  const find = (re, skip = []) => h.findIndex((x, i) => !skip.includes(i) && re.test(x) && !H.balance.test(x))
  const date = find(H.date)
  const map = { date, time: find(H.time, [date]), desc: find(H.desc, [date]), kind: find(H.kind, [date]), amount: find(H.amount, [date]), credit: -1, debit: -1, type: find(H.type, [date]) }
  // só tem "Histórico"? ele vira a descrição
  if (map.desc < 0 && map.kind >= 0) { map.desc = map.kind; map.kind = -1 }
  if (map.kind === map.desc) map.kind = -1
  if (map.amount < 0) {
    map.credit = find(H.credit)
    map.debit = find(H.debit)
  }
  // Completa pelo conteúdo quando o cabeçalho não ajuda
  const cols = header.length
  const score = (fn) => Array.from({ length: cols }, (_, i) => sample.filter((r) => fn(r[i])).length / Math.max(sample.length, 1))
  const used = () => Object.values(map).filter((v) => v >= 0)
  if (map.date < 0) {
    const s = score((v) => parseDate(v)); const i = s.indexOf(Math.max(...s)); if (s[i] > 0.6) map.date = i
  }
  if (map.amount < 0 && map.credit < 0 && map.debit < 0) {
    // 1º colunas com centavos (12,30 / 12.30); só depois inteiros — evita pegar coluna de código/ID
    const pickBest = (fn) => {
      const s = score(fn)
      let best = -1, bv = 0
      s.forEach((v, i) => { if (!used().includes(i) && v > bv && !H.balance.test(h[i])) { bv = v; best = i } })
      return bv > 0.6 ? best : -1
    }
    map.amount = pickBest((v) => parseAmount(v) != null && /[.,]\d{2}\s*[DC]?\)?$/.test(String(v).trim()))
    if (map.amount < 0) map.amount = pickBest((v) => parseAmount(v) != null && /^\(?-?\d+\)?$/.test(String(v).trim()))
  }
  if (map.desc < 0) {
    let best = -1, bl = 0
    for (let i = 0; i < cols; i++) {
      if (used().includes(i)) continue
      const avg = sample.reduce((a, r) => a + (/[a-z]/i.test(r[i] || '') ? String(r[i]).length : 0), 0) / Math.max(sample.length, 1)
      if (avg > bl) { bl = avg; best = i }
    }
    if (bl > 2) map.desc = best
  }
  const ok = map.date >= 0 && map.desc >= 0 && (map.amount >= 0 || map.credit >= 0 || map.debit >= 0)
  return { map, confident: ok }
}

function findHeaderRow(rows) {
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const r = rows[i].map(norm)
    const hasDate = r.some((x) => H.date.test(x))
    const hasVal = r.some((x) => H.amount.test(x) || H.credit.test(x) || H.debit.test(x))
    if (hasDate && hasVal && r.length >= 2) return i
  }
  return -1
}

export function prepareCSV(text) {
  const lines = text.split('\n').filter((l) => l.trim())
  if (lines.length < 1) throw new ParseError('empty', 'Não encontramos nenhuma linha no arquivo.', 'Confira se o extrato tem movimentações no período escolhido.')
  const delim = detectDelimiter(lines)
  let rows = csvRows(text, delim)
  const width = Math.max(...rows.map((r) => r.length))
  if (width < 2) throw new ParseError('columns', 'Não conseguimos separar as colunas desse arquivo.', 'O arquivo precisa ter pelo menos data, descrição e valor. Baixe o modelo de CSV para ver um exemplo.')
  let headerIdx = findHeaderRow(rows)
  let header
  if (headerIdx >= 0) {
    header = rows[headerIdx]
    rows = rows.slice(headerIdx + 1)
  } else {
    header = Array.from({ length: width }, (_, i) => `Coluna ${i + 1}`)
    // pula preâmbulo: linhas sem data no começo
    const first = rows.findIndex((r) => r.some((c) => parseDate(c)))
    rows = first >= 0 ? rows.slice(first) : rows
  }
  rows = rows.filter((r) => r.some((c) => c && c.trim()))
  if (!rows.length) throw new ParseError('no-rows', 'O arquivo só tem cabeçalho, sem movimentações.', 'Escolha um período com lançamentos no app do banco e exporte de novo.')
  const { map, confident } = guessMapping(header, rows.slice(0, 40))
  return { header, rows, map, confident, delim }
}

const SKIP_DESC = /^(saldo|saldo anterior|saldo do dia|saldo final|saldo inicial|s a l d o|total|subtotal|resumo)/i

const cleanText = (s) => String(s || '').replace(/\s+/g, ' ').trim()

// Descrição de compra no cartão costuma vir em colunas fixas: "NOME DO LUGAR      CIDADE     BRA".
// Fica só o nome (o que vem antes do primeiro bloco de 3+ espaços).
export function cleanDesc(raw) {
  const s = String(raw || '').replace(/\t/g, '   ').trim()
  const parts = s.split(/\s{3,}/).filter(Boolean)
  const name = parts.length > 1 && /[a-zà-ú]{2}/i.test(parts[0]) ? parts[0] : s
  return cleanText(name)
}

export function rowsToTransactions(rows, map) {
  const out = []
  const problems = []
  let fallbackYear = thisYear
  rows.forEach((r, idx) => {
    const line = idx + 1
    const kind = map.kind >= 0 ? cleanText(r[map.kind]) : ''
    const desc = cleanDesc(r[map.desc]) || kind
    if (SKIP_DESC.test(norm(desc))) return // linhas de saldo não são movimentações
    const pd = parseDate(r[map.date], fallbackYear)
    if (!pd) {
      if (r.filter(Boolean).length <= 1) return // linha decorativa
      problems.push({ line, raw: r.join(' · '), reason: r[map.date] ? `Data não reconhecida: “${r[map.date]}”` : 'Linha sem data' })
      return
    }
    fallbackYear = Number(pd.date.slice(0, 4))
    let amount = null
    if (map.amount >= 0) {
      amount = parseAmount(r[map.amount])
      if (amount != null && map.type >= 0) {
        const t = norm(r[map.type])
        if (/^(d|debito|saida|-)/.test(t) && amount > 0) amount = -amount
        if (/^(c|credito|entrada|\+)/.test(t) && amount < 0) amount = -amount
      }
    } else {
      const c = map.credit >= 0 ? parseAmount(r[map.credit]) : null
      const d = map.debit >= 0 ? parseAmount(r[map.debit]) : null
      if (c) amount = Math.abs(c)
      else if (d) amount = -Math.abs(d)
    }
    if (amount == null) {
      problems.push({ line, raw: r.join(' · '), reason: 'Valor ausente ou ilegível' })
      return
    }
    if (amount === 0) return
    const time = pd.time || (map.time >= 0 ? parseTime(r[map.time]) : null)
    out.push({ date: pd.date, time, amount, description: desc || 'Sem descrição', ...(kind && kind !== desc ? { kind } : {}), line })
  })
  return { items: out, problems }
}

// ---------- OFX ----------
export function parseOFX(text) {
  const blocks = text.match(/<STMTTRN>[\s\S]*?(<\/STMTTRN>|(?=<STMTTRN>)|(?=<\/BANKTRANLIST>))/gi) || []
  if (!blocks.length) throw new ParseError('ofx-empty', 'Esse OFX não tem movimentações.', 'Exporte de novo escolhendo um período com lançamentos.')
  const tag = (b, t) => {
    const m = b.match(new RegExp(`<${t}>([^<\\n\\r]*)`, 'i'))
    return m ? m[1].trim() : ''
  }
  const acct = (text.match(/<ACCTID>([^<\n\r]*)/i) || [])[1]?.trim() || null
  const items = []
  const problems = []
  blocks.forEach((b, i) => {
    const pd = parseDate(tag(b, 'DTPOSTED').slice(0, 14).replace(/^(\d{8})(\d{2})(\d{2}).*$/, '$1$2$3'))
    const amount = parseAmount(tag(b, 'TRNAMT').replace(',', '.'))
    const description = [tag(b, 'NAME'), tag(b, 'MEMO')].filter(Boolean).filter((v, j, a) => a.indexOf(v) === j).join(' — ') || 'Sem descrição'
    if (!pd || amount == null) {
      problems.push({ line: i + 1, raw: b.replace(/\s+/g, ' ').slice(0, 120), reason: !pd ? 'Data inválida no OFX' : 'Valor inválido no OFX' })
      return
    }
    if (amount === 0) return
    items.push({ date: pd.date, time: pd.time, amount, description: decodeEntities(description), fitid: tag(b, 'FITID') || null, line: i + 1 })
  })
  return { items, problems, account: acct }
}

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
}

// ---------- Hash do conteúdo (para detectar o MESMO arquivo reenviado) ----------
export async function hashText(text) {
  try {
    const data = new TextEncoder().encode(text.replace(/\s+/g, ' ').trim())
    const h = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    let h = 5381
    for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0
    return 'djb' + (h >>> 0).toString(16) + text.length
  }
}

export const TEMPLATE_CSV = `Data;Hora;Descrição;Valor
05/11/2026;08:14;Padaria Exemplo;-18,50
05/11/2026;12:40;Restaurante Exemplo;-46,90
06/11/2026;09:00;Salário Empresa Exemplo;5.400,00
06/11/2026;19:22;Mercado Exemplo;-312,45
`
