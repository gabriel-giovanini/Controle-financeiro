import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useSession } from '../../App'
import { useData, PageHeader } from './Shell'
import { answer } from '../../lib/insights'
import { Icon, IconButton } from '../../components/ui'
import { spring } from '../../lib/motion'

// =========================================================================
// Assistente — DEMONSTRAÇÃO. As respostas vêm de regras locais (insights.js).
// Para ligar a sua IA: troque `ask()` por uma chamada à API (mesmo retorno).
// =========================================================================
async function ask(question, txs) {
  await new Promise((r) => setTimeout(r, 650 + Math.random() * 500))
  return answer(question, txs)
}

const SUGGESTIONS = ['Para onde foi meu dinheiro?', 'Quais meus maiores gastos?', 'Quanto gastei com alimentação?', 'Tenho assinaturas recorrentes?', 'Como posso economizar?']

export default function Assistant() {
  const { user } = useSession()
  const { txs } = useData()
  const [msgs, setMsgs] = useState([{ id: 0, from: 'bot', text: `Oi, ${user.name.split(' ')[0]}. Pergunte sobre seus gastos e eu respondo com base nos seus extratos.` }])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const end = useRef(null)
  const field = useRef(null)

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, thinking])

  const send = async (text) => {
    const q = (text ?? input).trim()
    if (!q || thinking) return
    if (q.length > 500) return
    setInput('')
    setMsgs((m) => [...m, { id: Date.now(), from: 'me', text: q }])
    setThinking(true)
    try {
      const r = await Promise.race([ask(q, txs), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000))])
      setMsgs((m) => [...m, { id: Date.now() + 1, from: 'bot', text: r.text }])
    } catch {
      setMsgs((m) => [...m, { id: Date.now() + 1, from: 'bot', text: 'Não consegui responder agora. Tente de novo em instantes.', error: true }])
    } finally {
      setThinking(false)
      field.current?.focus()
    }
  }

  return (
    <div className="flex flex-col">
      <PageHeader kicker="Assistente · Demonstração" lines={['Pergunte do seu jeito.', 'Respondo com seus números.']} />
      <p className="t-sec -mt-6 mb-8 max-w-[60ch]">Esta é uma prévia: as respostas são calculadas no seu navegador com regras simples. A versão com IA completa chega em breve.</p>

      <div className="panel flex flex-col overflow-hidden h-[calc(100svh-300px)] lg:h-[calc(100svh-330px)] min-h-[440px]">
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 grid content-start gap-4" aria-live="polite">
          <AnimatePresence initial={false}>
            {msgs.map((m) => (
              <motion.div key={m.id} initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1, transition: spring }} className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
                {m.from === 'bot' && <span className="h-8 w-8 rounded-full grid place-items-center mr-3 mt-1 shrink-0 text-[#1a140b] font-display font-extrabold text-[12px]" style={{ background: 'radial-gradient(circle at 35% 30%, var(--brand-200), var(--brand-500))' }}>A</span>}
                <div className={`max-w-[85%] sm:max-w-[70%] rounded-[20px] px-5 py-3.5 text-[15px] leading-relaxed whitespace-pre-line ${m.from === 'me' ? 'bg-brand-100 text-[#1a140b] rounded-br-md' : `bg-surface-2 border border-line rounded-tl-md ${m.error ? 'text-danger' : 'text-[var(--text-body)]'}`}`}>
                  {m.text}
                </div>
              </motion.div>
            ))}
            {thinking && (
              <motion.div key="typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-3">
                <span className="h-8 w-8" />
                <div className="bg-surface-2 border border-line rounded-[20px] rounded-tl-md px-5 py-4 flex gap-1.5" aria-label="Digitando">
                  {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full bg-[var(--text-muted)]" style={{ animation: `blink 1.2s ${i * 0.15}s infinite` }} />)}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <div ref={end} />
        </div>

        <div className="border-t hairline p-4 sm:p-5">
          <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1" style={{ scrollbarWidth: 'none' }}>
            {SUGGESTIONS.map((s) => (
              <button key={s} onClick={() => send(s)} disabled={thinking} className="btn btn-secondary btn-sm shrink-0 !font-medium">{s}</button>
            ))}
          </div>
          <form className="flex gap-2 items-center" onSubmit={(e) => { e.preventDefault(); send() }}>
            <input ref={field} className="field flex-1" placeholder="Ex.: quanto gastei com Uber?" value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} aria-label="Sua pergunta" />
            <IconButton type="submit" icon="send" label="Enviar pergunta" disabled={!input.trim() || thinking} className="!bg-brand-100 !text-[#1a140b] !border-transparent hover:!bg-white disabled:!opacity-45" />
          </form>
        </div>
      </div>
    </div>
  )
}
