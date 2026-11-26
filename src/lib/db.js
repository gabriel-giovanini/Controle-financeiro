// =========================================================================
// Armazenamento do navegador (IndexedDB) com fallback em memória.
// Esta é a ÚNICA camada que sabe onde os dados moram. Para trocar por uma
// API real, reimplemente estas funções (get/put/del/all/query) com fetch.
// =========================================================================

const DB_NAME = 'aurum'
const DB_VERSION = 1
const STORES = {
  users: { keyPath: 'id', indexes: [['email', 'email', { unique: true }]] },
  transactions: { keyPath: 'id', indexes: [['userId', 'userId'], ['importId', 'importId']] },
  imports: { keyPath: 'id', indexes: [['userId', 'userId']] },
  kv: { keyPath: 'key', indexes: [] },
}

let dbPromise = null
let memoryMode = false
const memory = Object.fromEntries(Object.keys(STORES).map((k) => [k, new Map()]))

export class StorageError extends Error {
  constructor(code, message, cause) {
    super(message)
    this.code = code
    this.cause = cause
  }
}

export function isMemoryMode() {
  return memoryMode
}

function open() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      memoryMode = true
      return resolve(null)
    }
    let settled = false
    const done = (v) => { if (!settled) { settled = true; resolve(v) } }
    // Alguns navegadores (modo privado antigo) travam o open: timeout de segurança.
    const timer = setTimeout(() => { memoryMode = true; done(null) }, 4000)
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        const db = req.result
        for (const [name, cfg] of Object.entries(STORES)) {
          if (!db.objectStoreNames.contains(name)) {
            const s = db.createObjectStore(name, { keyPath: cfg.keyPath })
            for (const [iname, key, opts] of cfg.indexes) s.createIndex(iname, key, opts || {})
          }
        }
      }
      req.onsuccess = () => {
        clearTimeout(timer)
        const db = req.result
        db.onversionchange = () => db.close()
        done(db)
      }
      req.onerror = () => { clearTimeout(timer); memoryMode = true; done(null) }
      req.onblocked = () => { /* outra aba segurando versão antiga — aguarda timeout */ }
    } catch {
      clearTimeout(timer)
      memoryMode = true
      done(null)
    }
  })
  return dbPromise
}

function wrap(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function translate(err) {
  if (err instanceof StorageError) return err
  const name = err?.name || ''
  if (name === 'QuotaExceededError') return new StorageError('quota', 'O armazenamento do navegador está cheio. Exporte um backup e apague extratos antigos.', err)
  if (name === 'ConstraintError') return new StorageError('constraint', 'Esse registro já existe.', err)
  return new StorageError('unknown', 'Não foi possível acessar os dados deste navegador.', err)
}

async function tx(store, mode, fn) {
  const db = await open()
  if (!db) return fn(null)
  return new Promise((resolve, reject) => {
    let result
    let t
    try {
      t = db.transaction(store, mode)
    } catch (e) {
      return reject(translate(e))
    }
    t.oncomplete = () => resolve(result)
    t.onerror = () => reject(translate(t.error))
    t.onabort = () => reject(translate(t.error))
    Promise.resolve(fn(t.objectStore(store)))
      .then((r) => { result = r })
      .catch((e) => { try { t.abort() } catch { /* já finalizada */ } reject(translate(e)) })
  })
}

export async function get(store, key) {
  return tx(store, 'readonly', (s) => (s ? wrap(s.get(key)) : memory[store].get(key)))
}

export async function all(store) {
  return tx(store, 'readonly', (s) => (s ? wrap(s.getAll()) : [...memory[store].values()]))
}

export async function byIndex(store, index, value) {
  return tx(store, 'readonly', (s) => {
    if (s) return wrap(s.index(index).getAll(value))
    return [...memory[store].values()].filter((r) => r[STORES[store].indexes.find((i) => i[0] === index)[1]] === value)
  })
}

export async function put(store, value) {
  return tx(store, 'readwrite', (s) => {
    if (s) return wrap(s.put(value))
    if (store === 'users') {
      for (const u of memory.users.values()) if (u.email === value.email && u.id !== value.id) throw new StorageError('constraint', 'Esse registro já existe.')
    }
    memory[store].set(value[STORES[store].keyPath], structuredClone(value))
  })
}

export async function putMany(store, values) {
  if (!values.length) return
  return tx(store, 'readwrite', async (s) => {
    if (!s) { for (const v of values) memory[store].set(v[STORES[store].keyPath], structuredClone(v)); return }
    // dispara todas e aguarda — a transação faz commit atômico
    await Promise.all(values.map((v) => wrap(s.put(v))))
  })
}

export async function del(store, key) {
  return tx(store, 'readwrite', (s) => (s ? wrap(s.delete(key)) : memory[store].delete(key)))
}

export async function delMany(store, keys) {
  if (!keys.length) return
  return tx(store, 'readwrite', async (s) => {
    if (!s) { keys.forEach((k) => memory[store].delete(k)); return }
    await Promise.all(keys.map((k) => wrap(s.delete(k))))
  })
}

export async function estimate() {
  try {
    if (navigator.storage?.estimate) {
      const { usage, quota } = await navigator.storage.estimate()
      return { usage, quota }
    }
  } catch { /* indisponível */ }
  return null
}

export async function ready() {
  await open()
  return { memoryMode }
}
