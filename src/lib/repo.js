// =========================================================================
// Repositório de dados do app — a interface só conversa com ESTE arquivo.
// Hoje grava no IndexedDB (db.js); amanhã troque por chamadas à sua API
// mantendo as mesmas funções e retornos.
// =========================================================================
import * as db from './db.js'
import { categorize } from './categorize.js'
import { uid } from './format.js'

let channel = null
try { channel = new BroadcastChannel('aurum-sync') } catch { /* navegador antigo */ }
const notify = () => { try { channel?.postMessage({ t: Date.now() }) } catch { /* ignora */ } }
export function onExternalChange(fn) {
  if (!channel) return () => {}
  const h = () => fn()
  channel.addEventListener('message', h)
  return () => channel.removeEventListener('message', h)
}

const sortTx = (a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || b.createdAt - a.createdAt

export async function loadTransactions(userId) {
  const list = await db.byIndex('transactions', 'userId', userId)
  return list.sort(sortTx)
}

export async function loadImports(userId) {
  const list = await db.byIndex('imports', 'userId', userId)
  return list.sort((a, b) => b.createdAt - a.createdAt)
}

export async function findImportByHash(userId, hash) {
  return (await loadImports(userId)).find((i) => i.fileHash === hash) || null
}

export async function saveImport({ user, fileName, fileHash, format, items, stats }) {
  const importId = uid('imp_')
  const now = Date.now()
  const txs = items.map((it, i) => ({
    id: uid('tx_'),
    userId: user.id,
    importId,
    date: it.date,
    time: it.time || null,
    amount: it.amount,
    description: it.description,
    ...(it.kind ? { kind: it.kind } : {}),
    category: it.category || categorize(it.description, it.amount, user.learned || {}, it.kind),
    fitid: it.fitid || null,
    forcedDuplicate: Boolean(it.dup),
    createdAt: now + i,
  }))
  const dates = txs.map((t) => t.date).sort()
  const rec = {
    id: importId,
    userId: user.id,
    fileName,
    fileHash,
    format,
    createdAt: now,
    count: txs.length,
    from: dates[0] || null,
    to: dates[dates.length - 1] || null,
    duplicatesIgnored: stats.duplicatesIgnored,
    problems: stats.problems,
  }
  // grava transações primeiro; se falhar, nada do import fica pela metade
  await db.putMany('transactions', txs)
  try {
    await db.put('imports', rec)
  } catch (e) {
    await db.delMany('transactions', txs.map((t) => t.id)).catch(() => {})
    throw e
  }
  notify()
  return { import: rec, transactions: txs }
}

export async function deleteImport(userId, importId) {
  const txs = (await db.byIndex('transactions', 'importId', importId)).filter((t) => t.userId === userId)
  const rec = await db.get('imports', importId)
  await db.delMany('transactions', txs.map((t) => t.id))
  if (rec) await db.del('imports', importId)
  notify()
  return { import: rec, transactions: txs }
}

export async function restore({ import: rec, transactions }) {
  if (transactions?.length) await db.putMany('transactions', transactions)
  if (rec) await db.put('imports', rec)
  notify()
}

export async function updateTransaction(t) {
  await db.put('transactions', t)
  notify()
  return t
}

export async function updateMany(list) {
  await db.putMany('transactions', list)
  notify()
}

export async function deleteTransactions(ids) {
  const removed = []
  for (const id of ids) {
    const t = await db.get('transactions', id)
    if (t) removed.push(t)
  }
  await db.delMany('transactions', ids)
  notify()
  return removed
}

export async function addManual(user, data) {
  const t = {
    id: uid('tx_'),
    userId: user.id,
    importId: 'manual',
    date: data.date,
    time: data.time || null,
    amount: data.amount,
    description: data.description,
    category: data.category || categorize(data.description, data.amount, user.learned || {}),
    fitid: null,
    createdAt: Date.now(),
  }
  await db.put('transactions', t)
  notify()
  return t
}

export async function exportAll(user) {
  return {
    app: 'aurum',
    version: 1,
    exportedAt: new Date().toISOString(),
    user: { name: user.name, email: user.email, plan: user.plan, learned: user.learned || {} },
    imports: await loadImports(user.id),
    transactions: await loadTransactions(user.id),
    budgets: await getPref(user.id, 'budgets', {}),
  }
}

export function validateBackup(json) {
  if (!json || json.app !== 'aurum' || !Array.isArray(json.transactions)) return 'Esse arquivo não é um backup do Aurum.'
  const bad = json.transactions.find((t) => !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !Number.isInteger(t.amount) || typeof t.description !== 'string')
  if (bad) return 'O backup está corrompido: há lançamentos com dados inválidos.'
  return null
}

export async function importBackup(user, json) {
  const err = validateBackup(json)
  if (err) throw new Error(err)
  const existing = new Set((await loadTransactions(user.id)).map((t) => t.id))
  const txs = json.transactions.filter((t) => !existing.has(t.id)).map((t) => ({ ...t, userId: user.id }))
  const imps = (json.imports || []).map((i) => ({ ...i, userId: user.id }))
  await db.putMany('transactions', txs)
  await db.putMany('imports', imps)
  // limites do orçamento: os do backup completam os atuais (os atuais têm prioridade)
  if (json.budgets && typeof json.budgets === 'object') await setPref(user.id, 'budgets', { ...json.budgets, ...(await getPref(user.id, 'budgets', {})) })
  notify()
  return txs.length
}

export async function wipe(userId) {
  const txs = await db.byIndex('transactions', 'userId', userId)
  const imps = await db.byIndex('imports', 'userId', userId)
  await db.delMany('transactions', txs.map((t) => t.id))
  await db.delMany('imports', imps.map((i) => i.id))
  notify()
}

// Preferências simples (kv)
export async function getPref(userId, key, fallback) {
  const r = await db.get('kv', `${userId}:${key}`).catch(() => null)
  return r ? r.value : fallback
}
export async function setPref(userId, key, value) {
  await db.put('kv', { key: `${userId}:${key}`, value })
}
