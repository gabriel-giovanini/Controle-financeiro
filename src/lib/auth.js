// Autenticação FICTÍCIA (fase de teste): contas ficam neste navegador.
// Senha guardada como hash SHA-256 + sal — nunca em texto puro.
// Para produção: troque estas funções por chamadas à sua API de auth.
import * as db from './db.js'
import { uid } from './format.js'

const SESSION_KEY = 'aurum.session'
const ATTEMPTS_KEY = 'aurum.attempts'
const SESSION_DAYS = 7

export class AuthError extends Error {
  constructor(field, message) {
    super(message)
    this.field = field
  }
}

export const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e).trim())

export function passwordStrength(p) {
  let s = 0
  if (p.length >= 8) s++
  if (p.length >= 12) s++
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++
  if (/\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p)) s++
  return Math.min(4, s) // 0..4
}

async function hash(password, salt) {
  try {
    const data = new TextEncoder().encode(salt + ':' + password)
    const buf = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    // contexto sem crypto.subtle (ex.: http fora de localhost)
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57
    const str = salt + ':' + password
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i)
      h1 = Math.imul(h1 ^ ch, 2654435761)
      h2 = Math.imul(h2 ^ ch, 1597334677)
    }
    return 'fb' + (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16)
  }
}

function safeLS() {
  try {
    const k = '__t'
    localStorage.setItem(k, '1')
    localStorage.removeItem(k)
    return localStorage
  } catch {
    const mem = {}
    return { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v) }, removeItem: (k) => { delete mem[k] } }
  }
}
const ls = safeLS()

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(ls.getItem(key))
    return v ?? fallback
  } catch {
    return fallback
  }
}

function lockState() {
  const a = readJSON(ATTEMPTS_KEY, { count: 0, until: 0 })
  return a
}

export function lockedFor() {
  const a = lockState()
  return Math.max(0, Math.ceil((a.until - Date.now()) / 1000))
}

function registerFail() {
  const a = lockState()
  a.count = (a.count || 0) + 1
  if (a.count >= 5) { a.until = Date.now() + 30_000; a.count = 0 }
  ls.setItem(ATTEMPTS_KEY, JSON.stringify(a))
}

export async function signUp({ name, email, password }) {
  name = String(name || '').trim()
  email = String(email || '').trim().toLowerCase()
  if (name.length < 2) throw new AuthError('name', 'Conte pra gente como podemos te chamar.')
  if (!emailOk(email)) throw new AuthError('email', 'Esse e-mail não parece válido. Confira se tem “@” e domínio.')
  if (password.length < 8) throw new AuthError('password', 'Use pelo menos 8 caracteres.')
  const existing = (await db.all('users')).find((u) => u.email === email)
  if (existing) throw new AuthError('email', 'Já existe uma conta com esse e-mail neste navegador. Que tal entrar?')
  const salt = uid()
  const user = { id: uid('u_'), name, email, salt, hash: await hash(password, salt), plan: 'essencial', createdAt: Date.now(), learned: {} }
  try {
    await db.put('users', user)
  } catch (e) {
    if (e.code === 'constraint') throw new AuthError('email', 'Já existe uma conta com esse e-mail.')
    throw e
  }
  startSession(user.id)
  return publicUser(user)
}

export async function signIn({ email, password }) {
  const wait = lockedFor()
  if (wait > 0) throw new AuthError('form', `Muitas tentativas. Aguarde ${wait}s e tente de novo.`)
  email = String(email || '').trim().toLowerCase()
  if (!emailOk(email)) throw new AuthError('email', 'Digite um e-mail válido.')
  if (!password) throw new AuthError('password', 'Digite sua senha.')
  const user = (await db.all('users')).find((u) => u.email === email)
  if (!user || (await hash(password, user.salt)) !== user.hash) {
    registerFail()
    throw new AuthError('form', 'E-mail ou senha não conferem.')
  }
  ls.removeItem(ATTEMPTS_KEY)
  startSession(user.id)
  return publicUser(user)
}

function startSession(userId) {
  ls.setItem(SESSION_KEY, JSON.stringify({ userId, exp: Date.now() + SESSION_DAYS * 864e5 }))
}

export function signOut() {
  ls.removeItem(SESSION_KEY)
}

export async function currentUser() {
  const s = readJSON(SESSION_KEY, null)
  if (!s || !s.userId || s.exp < Date.now()) {
    if (s) ls.removeItem(SESSION_KEY)
    return null
  }
  const u = await db.get('users', s.userId)
  if (!u) { ls.removeItem(SESSION_KEY); return null }
  return publicUser(u)
}

export async function updateUser(id, patch) {
  const u = await db.get('users', id)
  if (!u) throw new AuthError('form', 'Sessão expirada. Entre novamente.')
  const next = { ...u, ...patch }
  await db.put('users', next)
  return publicUser(next)
}

export async function deleteUser(id) {
  await db.del('users', id)
  signOut()
}

function publicUser(u) {
  const { hash: _h, salt: _s, ...rest } = u
  return rest
}

export const SESSION_STORAGE_KEY = SESSION_KEY
