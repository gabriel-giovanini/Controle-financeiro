// App: rotas, sessão e recuperação de erro
import { Component, createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import * as auth from './lib/auth'
import { ready } from './lib/db'
import { Button, Logo, ToastProvider } from './components/ui'
import Landing from './pages/Landing'
import AuthPage from './pages/Auth'

const AppShell = lazy(() => import('./pages/app/Shell'))

// ---------------------------------------------------------------- Rotas (hash, sem servidor)
export function navigate(path) {
  if (location.hash.slice(1) !== path) location.hash = path
}
function useRoute() {
  const get = () => location.hash.slice(1) || '/'
  const [route, setRoute] = useState(get)
  useEffect(() => {
    const on = () => {
      setRoute(get())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

// ---------------------------------------------------------------- Sessão
// mantém o mesmo contexto entre recarregamentos do Vite (HMR); em produção é só createContext
const SessionCtx = (globalThis.__aurumSessionCtx ||= createContext(null))
export const useSession = () => useContext(SessionCtx)

function SessionProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, memoryMode: false })
  const refresh = useCallback(async () => {
    try {
      const { memoryMode } = await ready()
      const user = await auth.currentUser()
      setState({ loading: false, user, memoryMode })
    } catch {
      setState({ loading: false, user: null, memoryMode: true })
    }
  }, [])
  useEffect(() => { refresh() }, [refresh])
  // outra aba fez login/logout
  useEffect(() => {
    const on = (e) => { if (e.key === auth.SESSION_STORAGE_KEY) refresh() }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [refresh])
  const value = useMemo(() => ({
    ...state,
    setUser: (user) => setState((s) => ({ ...s, user })),
    signOut: () => { auth.signOut(); setState((s) => ({ ...s, user: null })); navigate('/') },
    refresh,
  }), [state, refresh])
  return <SessionCtx.Provider value={value}>{children}</SessionCtx.Provider>
}

// ---------------------------------------------------------------- Erros de renderização
class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('[Aurum]', error, info) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="min-h-screen grid place-items-center gutter">
        <div className="max-w-[520px]">
          <Logo />
          <p className="kicker mt-12 mb-4">Algo saiu do lugar</p>
          <h1 className="t-page mb-4">Essa tela encontrou um erro.<br /><span className="dim">Seus dados continuam salvos.</span></h1>
          <p className="t-body mb-8">Recarregar costuma resolver. Se o erro voltar, volte para o início e tente por outro caminho.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" arrow onClick={() => location.reload()}>Recarregar</Button>
            <Button variant="secondary" onClick={() => { location.hash = '/'; location.reload() }}>Ir para o início</Button>
          </div>
          <details className="mt-8 t-sec"><summary className="cursor-pointer">Detalhes técnicos</summary><pre className="mt-3 whitespace-pre-wrap text-[12px]">{String(this.state.error?.message || this.state.error)}</pre></details>
        </div>
      </div>
    )
  }
}

function Splash() {
  return (
    <div className="min-h-screen grid place-items-center">
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }}>
        <Logo size={40} withText={false} />
      </motion.div>
    </div>
  )
}

function Router() {
  const route = useRoute()
  const { loading, user } = useSession()

  // Guardas de rota
  useEffect(() => {
    if (loading) return
    if (route.startsWith('/app') && !user) navigate('/entrar?volta=' + encodeURIComponent(route))
    if ((route.startsWith('/entrar') || route.startsWith('/criar-conta')) && user) navigate('/app/visao-geral')
  }, [route, user, loading])

  if (loading) return <Splash />
  let page
  let key = route.split('?')[0]
  if (route.startsWith('/app') && user) { page = <AppShell route={route} />; key = 'app' }
  else if (route.startsWith('/entrar')) page = <AuthPage mode="login" route={route} />
  else if (route.startsWith('/criar-conta')) page = <AuthPage mode="signup" route={route} />
  else if (route.startsWith('/app')) page = <Splash />
  else page = <Landing />

  return (
    <AnimatePresence mode="wait">
      <motion.div className="relative" key={key.startsWith('/entrar') || key.startsWith('/criar') ? 'auth' : key} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: 0.35 } }} exit={{ opacity: 0, transition: { duration: 0.2 } }}>
        <Suspense fallback={<Splash />}>{page}</Suspense>
      </motion.div>
    </AnimatePresence>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <SessionProvider>
          <div className="atmosphere" aria-hidden="true" />
          <div className="relative z-[1]">
            <Router />
          </div>
        </SessionProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}
