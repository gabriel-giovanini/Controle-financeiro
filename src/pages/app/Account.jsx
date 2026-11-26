import { useEffect, useRef, useState } from 'react'
import { useSession } from '../../App'
import { useData, PageHeader } from './Shell'
import * as auth from '../../lib/auth'
import * as repo from '../../lib/repo'
import { estimate } from '../../lib/db'
import { planOf } from '../../lib/plans'
import { plural } from '../../lib/format'
import { Button, ConfirmModal, Field, SavedIndicator, useToast } from '../../components/ui'

function Row({ title, body, children, danger }) {
  return (
    <div className="grid md:grid-cols-[1fr_auto] gap-4 md:gap-10 items-center py-6 border-b hairline last:border-0">
      <div>
        <h3 className={`text-[15px] font-semibold mb-1 ${danger ? 'text-danger' : 'text-ink'}`}>{title}</h3>
        <p className="t-sec max-w-[56ch]">{body}</p>
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </div>
  )
}

const fmtBytes = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`)

export default function Account() {
  const { user, setUser, signOut } = useSession()
  const { txs, imports, reload } = useData()
  const toast = useToast()
  const [name, setName] = useState(user.name)
  const [nameErr, setNameErr] = useState('')
  const [saved, setSaved] = useState(0)
  const [usage, setUsage] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const fileRef = useRef(null)

  useEffect(() => { estimate().then(setUsage) }, [txs.length])

  const saveName = async () => {
    const v = name.trim()
    if (v === user.name) return
    if (v.length < 2) { setNameErr('Use pelo menos 2 letras.'); return }
    try {
      setUser(await auth.updateUser(user.id, { name: v }))
      setSaved((n) => n + 1)
    } catch { toast('Não foi possível salvar o nome.', { tone: 'danger' }) }
  }

  const exportData = async () => {
    try {
      const data = await repo.exportAll(user)
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `aurum-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      toast('Backup exportado', { tone: 'success' })
    } catch { toast('Não foi possível exportar agora.', { tone: 'danger' }) }
  }

  const importData = async (file) => {
    if (!file) return
    if (file.size > 20 * 1024 * 1024) return toast('Backup grande demais (máximo 20 MB).', { tone: 'danger' })
    try {
      const json = JSON.parse(await file.text())
      const n = await repo.importBackup(user, json)
      await reload()
      toast(n ? `${plural(n, 'lançamento restaurado', 'lançamentos restaurados')}` : 'Tudo desse backup já estava aqui.', { tone: 'success' })
    } catch (e) {
      toast(e instanceof SyntaxError ? 'Esse arquivo não é um JSON válido.' : e.message || 'Não foi possível restaurar.', { tone: 'danger', duration: 5000 })
    }
  }

  return (
    <div>
      <PageHeader kicker="Conta · Dados" lines={['Sua conta,', 'seus dados, suas regras.']} />

      <section className="panel px-6 sm:px-8 py-2 mb-8">
        <div className="grid md:grid-cols-2 gap-6 py-6 border-b hairline">
          <div>
            <Field label="Nome" value={name} error={nameErr} onChange={(e) => { setName(e.target.value); setNameErr('') }} onBlur={saveName} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} hint="Salva ao sair do campo." />
            <div className="h-5 mt-1"><SavedIndicator tick={saved} /></div>
          </div>
          <Field label="E-mail" value={user.email} readOnly hint="Troca de e-mail chega em breve." />
        </div>
        <Row title={`Plano ${planOf(user.plan).name}`} body="Grátis durante a fase de teste. Você pode trocar quando quiser.">
          <a href="#/app/planos" className="btn btn-secondary">Ver planos <span className="arrow">›</span></a>
        </Row>
      </section>

      <h2 className="t-card mb-4">Dados</h2>
      <section className="panel px-6 sm:px-8 py-2 mb-8">
        <Row title="Onde ficam" body={`Neste navegador. ${plural(txs.length, 'lançamento', 'lançamentos')} em ${plural(imports.length, 'extrato', 'extratos')}${usage ? ` · ${fmtBytes(usage.usage)} usados` : ''}. Limpar os dados do navegador apaga tudo — exporte um backup antes.`} />
        <Row title="Backup" body="Baixe tudo em um arquivo JSON ou restaure um backup anterior. Lançamentos repetidos não são duplicados.">
          <Button variant="secondary" icon="download" onClick={exportData} disabled={!txs.length}>Exportar</Button>
          <Button variant="ghost" icon="upload" onClick={() => fileRef.current?.click()}>Restaurar</Button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { importData(e.target.files?.[0]); e.target.value = '' }} />
        </Row>
      </section>

      <h2 className="t-card mb-4">Zona sensível</h2>
      <section className="panel px-6 sm:px-8 py-2">
        <Row title="Sair" body="Encerra a sessão neste navegador. Seus dados continuam salvos.">
          <Button variant="secondary" icon="logout" onClick={signOut}>Sair</Button>
        </Row>
        <Row danger title="Apagar todos os lançamentos" body="Remove extratos e lançamentos. A conta continua existindo.">
          <Button variant="danger" onClick={() => setConfirm('wipe')} disabled={!txs.length}>Apagar dados</Button>
        </Row>
        <Row danger title="Excluir conta" body="Apaga a conta e todos os dados dela neste navegador. Não dá para desfazer.">
          <Button variant="danger" onClick={() => setConfirm('delete')}>Excluir conta</Button>
        </Row>
      </section>

      <ConfirmModal
        open={confirm === 'wipe'}
        onClose={() => setConfirm(null)}
        title="Apagar todos os lançamentos?"
        body={<>Isso remove {plural(txs.length, 'lançamento', 'lançamentos')} e {plural(imports.length, 'extrato', 'extratos')}. Não há como desfazer — se quiser, exporte um backup antes.</>}
        confirmLabel="Apagar tudo"
        onConfirm={async () => {
          try { await repo.wipe(user.id); await reload(); setConfirm(null); toast('Dados apagados') } catch { toast('Não foi possível apagar agora.', { tone: 'danger' }) }
        }}
      />
      <ConfirmModal
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title="Excluir sua conta?"
        body="A conta e todos os lançamentos serão apagados deste navegador. Essa ação é definitiva."
        confirmLabel="Excluir conta"
        requireText="excluir"
        onConfirm={async () => {
          try { await repo.wipe(user.id); await auth.deleteUser(user.id); setConfirm(null); signOut() } catch { toast('Não foi possível excluir agora.', { tone: 'danger' }) }
        }}
      />
    </div>
  )
}
