// Categorização por palavras-chave (local). Amanhã pode ser substituída por IA
// mantendo a mesma assinatura: categorize(description, amountCents) -> categoryId

export const CATEGORIES = [
  { id: 'moradia', name: 'Moradia', color: 'var(--cat-4)' },
  { id: 'alimentacao', name: 'Alimentação', color: 'var(--cat-3)' },
  { id: 'mercado', name: 'Mercado', color: 'var(--cat-6)' },
  { id: 'transporte', name: 'Transporte', color: 'var(--cat-7)' },
  { id: 'assinaturas', name: 'Assinaturas', color: 'var(--cat-5)' },
  { id: 'saude', name: 'Saúde', color: 'var(--cat-2)' },
  { id: 'lazer', name: 'Lazer', color: 'var(--cat-9)' },
  { id: 'compras', name: 'Compras', color: 'var(--cat-1)' },
  { id: 'educacao', name: 'Educação', color: 'var(--cat-10)' },
  { id: 'contas', name: 'Contas e serviços', color: 'var(--cat-8)' },
  { id: 'transferencias', name: 'Transferências', color: 'var(--brand-700)' },
  { id: 'investimentos', name: 'Investimentos', color: 'var(--brand-300)' },
  { id: 'tarifas', name: 'Tarifas e juros', color: 'var(--danger)' },
  { id: 'receitas', name: 'Receitas', color: 'var(--success)' },
  { id: 'outros', name: 'Outros', color: 'rgba(251,247,238,.35)' },
]
export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))
export const catOf = (id) => CAT[id] || CAT.outros

const RULES = [
  ['receitas', /salario|salário|pagamento recebido|proventos|rendimento|cashback|reembolso|estorno|pix recebido|ted recebida|doc recebido|credito em conta/],
  ['investimentos', /aplicacao|aplicação|resgate|cdb|tesouro|corretora|invest|poupanca|lci|lca|fundo/],
  ['tarifas', /tarifa|juros|iof|multa|anuidade|encargo|cesta de servicos|mora/],
  ['moradia', /aluguel|condominio|condomínio|iptu|imobiliaria|financiamento hab/],
  ['contas', /energia|enel|light|cemig|copel|sabesp|agua|água|gas |comgas|internet|vivo|claro|tim |oi |net |telefon|celular|seguro/],
  ['assinaturas', /netflix|spotify|disney|hbo|max |prime video|amazon prime|youtube|apple\.com|icloud|google one|deezer|globoplay|assinatura|chatgpt|openai|adobe|microsoft/],
  ['alimentacao', /ifood|rappi|99 ?food|keeta|restaurante|lanchonete|cantina|hamburg|pastel|acai|sorvet|doceria|confeitaria|churrasc|esfiha|temaker|espetinho|marmita|padaria|cafe|café|starbucks|mcdonald|burger|bk |subway|pizza|outback|bar |boteco|delivery|sushi|zé delivery|ze delivery/],
  ['transporte', /uber|99app|99 pop|99pop|99 tecnologia|99 taxi|cabify|combustivel|combustível|posto|shell|ipiranga|petrobras|br mania|estacion|metro|metrô|onibus|ônibus|bilhete unico|sem parar|veloe|conectcar|pedagio|pedágio/],
  ['mercado', /mercado|supermerc|carrefour|pao de acucar|pão de açúcar|extra |assai|assaí|atacad|hortifruti|dia %|sams club|oba /],
  ['saude', /farmacia|farmácia|drogasil|droga raia|drogaria|pague menos|hospital|clinica|clínica|laborat|unimed|amil|sulamerica|odonto|academia|smart fit|smartfit|psicolog/],
  ['educacao', /escola|faculdade|universidade|curso|udemy|alura|livraria|colegio|colégio|mensalidade escolar/],
  ['lazer', /cinema|ingresso|show|teatro|steam|playstation|xbox|nintendo|viagem|hotel|airbnb|booking|decolar|latam|gol |azul /],
  ['compras', /amazon|mercado livre|mercadolivre|shopee|magalu|magazine|americanas|shein|aliexpress|renner|riachuelo|c&a|zara|centauro|netshoes|kabum|loja/],
  ['transferencias', /pix enviado|pix|ted|doc |transferencia|transferência|transf/],
]

export function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9&%.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// kind = "Histórico" do banco (ex.: "Pix enviado", "Compra no débito"), usado quando a descrição sozinha não diz nada
export function categorize(description, amount, learned = {}, kind = '') {
  // Regras aprendidas pelo usuário (edição manual) têm prioridade
  const store = learned[storeRuleKey(description)]
  if (store) return store
  const key = learnKey(description)
  if (learned[key]) return learned[key]
  const byRules = (text) => {
    const n = normalize(text)
    if (!n) return null
    const padded = ` ${n} `
    for (const [cat, re] of RULES) {
      if (cat === 'receitas' && amount < 0) continue
      if (re.test(padded) || re.test(n)) return cat
    }
    return null
  }
  return byRules(description) || byRules(kind) || (amount > 0 ? 'receitas' : 'outros')
}

// Chave para "aprender" uma categoria: descrição sem números (datas, códigos)
export function learnKey(description) {
  return normalize(description).replace(/[0-9.%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40)
}

// ---------------------------------------------------------------- Lojas
// Tira da descrição o que não é o nome do lugar: "Compra cartão", "PAG*", "IFD*",
// "Pix enviado", números, datas, "Ltda". Ex.: "IFD*BK BRASIL 0423" → "BK Brasil".
const PREFIX = /^(?:compra\s+(?:no\s+)?(?:cart[aã]o|d[eé]bito|cr[eé]dito)(?:\s+de)?|compra|pagamento(?:\s+de)?|pgto|pag\s*\*|d[eé]bito(?:\s+autom[aá]tico)?|pix\s+(?:enviado|recebido)(?:\s+(?:para|de))?|ted\s+(?:enviada|recebida)|transfer[eê]ncia\s+(?:enviada|recebida)(?:\s+(?:para|de))?|(?:ifd|mp|pp|pg|ec|paypal|pagseguro|sumup|stone|cielo)\s*\*)\s*/i
const SUFFIX = /\s+(?:ltda|s\.?\/?a|me|eireli|epp|br|bra)\.?$/i

export function merchantName(description) {
  let s = String(description || '').replace(/\s+/g, ' ').trim()
  for (let i = 0; i < 3 && PREFIX.test(s); i++) s = s.replace(PREFIX, '')
  const part = s.split(/\s*[*·|]\s*|\s+-\s+/).find((p) => p.replace(/[^a-zà-ú]/gi, '').length >= 2) || s
  // tira datas (05/11), horas (14:30) e códigos longos (0423, 123456); mantém números curtos do nome ("99 Food")
  s = part.split(/\s{3,}/)[0]
    .replace(/\.com(\.br)?\b/gi, '')
    .replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b|\b\d{1,2}:\d{2}\b|\b\d{4,}\b|#\d+/g, ' ')
    .replace(/\s+/g, ' ').trim()
  for (let i = 0; i < 2; i++) s = s.replace(SUFFIX, '')
  s = s.split(' ').slice(0, 4).join(' ')
  if (!s) return String(description || '').trim() || 'Sem nome'
  // TUDO MAIÚSCULO ou tudo minúsculo → Título
  if (s === s.toUpperCase() || s === s.toLowerCase()) {
    s = s.toLowerCase().replace(/(^|\s)(\S)/g, (m, sp, c) => sp + c.toUpperCase())
      .replace(/\b(Bk|Kfc|Bb|Cvc|Mc)\b/g, (w) => w.toUpperCase())
  }
  return s
}

export const merchantKey = (description) => normalize(merchantName(description)).replace(/[.%]/g, '').trim()
export const storeRuleKey = (description) => 'loja:' + merchantKey(description)

// Descrição que é só uma data ("05/11/2026"): sinal de extrato lido por uma versão antiga
// do leitor, que pegou a coluna "Data Lançamento" como descrição.
export const looksLikeDate = (s) => /^\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?$/.test(String(s || '').trim())
