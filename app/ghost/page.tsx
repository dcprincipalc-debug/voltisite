'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { sb } from '@/lib/supabase'
import { Logo, Pill, useSettings, useToast } from '@/components/ui'
import { GhostOverview } from '@/components/GhostOverview'
import { PF, SIT, brl, dt, monthKey, planStats, type Model, type Payment, type Plan, type Sit } from '@/lib/plan'

type Profile = { id: string; name: string; email: string; cpf: string; phone: string; city: string; uf: string; street: string; number: string; district: string; cep: string; role: string; created_at: string }
type Refund = { id: string; plan_id: string; user_id: string; paid: number; fee: number; amount: number; within7: boolean; pix_key: string; status: string; created_at: string; paid_at: string | null }
type Draw = { month: string; plan_id: string; user_name: string; model: string; prize: number; participants: number; created_at: string }
type Tab = 'geral' | 'clientes' | 'pagamentos' | 'reembolsos' | 'entregas' | 'sorteio' | 'config'
const TABS: [Tab, string][] = [['geral', 'Visão geral'], ['clientes', 'Clientes'], ['pagamentos', 'Pagamentos'], ['reembolsos', 'Reembolsos'], ['entregas', 'Entregas'], ['sorteio', 'Sorteio do mês'], ['config', 'Configurações']]
const METHOD: Record<string, string> = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão', manual: 'Pix (chave)', sorteio: 'Sorteio' }
const PST: Record<string, [string, string]> = { pendente: ['p-warn', 'Aguardando'], confirmado: ['p-ok', 'Confirmado'], recusado: ['p-bad', 'Recusado'], expirado: ['p-gray', 'Expirado'] }

function csv(name: string, rows: (string | number)[][]) {
  const body = rows.map((r) => r.map((v) => '"' + String(v ?? '').replace(/"/g, '""') + '"').join(';')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' }))
  a.download = name; a.click()
}

export default function Ghost() {
  const router = useRouter()
  const { settings: c, reload: reloadSettings } = useSettings()
  const { toast, node } = useToast()
  const [ok, setOk] = useState(false)
  const [tab, setTab] = useState<Tab>('geral')
  const [users, setUsers] = useState<Profile[]>([])
  const [plans, setPlans] = useState<Plan[]>([])
  const [pays, setPays] = useState<Payment[]>([])
  const [refunds, setRefunds] = useState<Refund[]>([])
  const [draws, setDraws] = useState<Draw[]>([])
  const [filter, setFilter] = useState<Sit | 'todos'>('todos')
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data: u } = await sb().auth.getUser()
    if (!u.user) { router.replace('/entrar'); return }
    const { data: me } = await sb().from('profiles').select('role').eq('id', u.user.id).single()
    if (me?.role !== 'ghost') { router.replace('/app'); return }
    const [a, b, d, e, f] = await Promise.all([
      sb().from('profiles').select('*').order('created_at', { ascending: false }),
      sb().from('plans').select('*').order('created_at', { ascending: false }),
      sb().from('payments').select('*').order('created_at', { ascending: false }),
      sb().from('refunds').select('*').order('created_at', { ascending: false }),
      sb().from('draws').select('*').order('month', { ascending: false }),
    ])
    setUsers((a.data || []) as Profile[]); setPlans((b.data || []) as Plan[]); setPays((d.data || []) as Payment[]); setRefunds((e.data || []) as Refund[]); setDraws((f.data || []) as Draw[])
    setOk(true)
  }, [router])
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t) }, [load])

  const uById = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users])
  const rows = useMemo(() => plans.map((p) => ({ p, u: uById[p.user_id], st: planStats(p, pays) })), [plans, pays, uById])
  const conf = pays.filter((p) => p.status === 'confirmado' && p.method !== 'sorteio')
  const mk = monthKey()
  const monthIn = conf.filter((p) => monthKey(new Date(p.confirmed_at || p.created_at)) === mk).reduce((a, p) => a + Number(p.amount), 0)
  const count = (s: Sit) => rows.filter((r) => r.st.sit === s).length
  const pendPays = pays.filter((p) => p.status === 'pendente')
  const pendRef = refunds.filter((r) => r.status === 'pendente')
  const toDeliver = rows.filter((r) => r.st.sit === 'quitado')
  const elig = rows.filter((r) => r.st.eligible && r.p.status === 'ativo')
  const drawThisMonth = draws.find((d) => d.month === mk)

  async function upd(table: string, id: string, v: Record<string, unknown>, msg: string) {
    const { error } = await sb().from(table).update(v).eq('id', id)
    if (error) toast('Erro: ' + error.message); else { toast(msg); load() }
  }
  async function drawApi(body: Record<string, unknown>) {
    const r = await fetch('/api/draw', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { toast(j.error || 'Erro'); return null }
    return j
  }
  async function logout() { await sb().auth.signOut(); router.replace('/') }

  if (!ok) return <div className="wrap" style={{ padding: 60 }}><span className="mut">Carregando…</span></div>

  const shown = rows.filter((r) => (filter === 'todos' || r.st.sit === filter) && (!search || (r.u?.name + ' ' + r.u?.email + ' ' + r.u?.cpf).toLowerCase().includes(search.toLowerCase())))

  return (
    <div style={{ display: 'flex', minHeight: '100vh', position: 'relative' }}>
      <div className="ghost-wm" aria-hidden="true">VOLTI</div>
      <aside className="side" style={{ width: 240, borderRight: '1px solid var(--line)', padding: 20, flexShrink: 0, position: 'relative', zIndex: 1, background: 'rgba(10,11,10,.6)' }}>
        <Logo /><div className="mut" style={{ fontSize: 12, margin: '6px 0 24px', letterSpacing: 1 }}>PAINEL GHOST</div>
        {TABS.map(([k, l]) => (
          <a key={k} href="#" className={tab === k ? 'on' : ''} onClick={(e) => { e.preventDefault(); setTab(k) }}>
            {l}{k === 'pagamentos' && pendPays.length ? ` (${pendPays.length})` : k === 'reembolsos' && pendRef.length ? ` (${pendRef.length})` : k === 'entregas' && toDeliver.length ? ` (${toDeliver.length})` : ''}
          </a>
        ))}
        <ClientLink toast={toast} />
        <button className="btn o s" style={{ marginTop: 16, width: '100%' }} onClick={logout}>Sair</button>
      </aside>
      <main style={{ flex: 1, minWidth: 0, padding: 32, position: 'relative', zIndex: 1 }}>
        {tab === 'geral' ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 20 }}>
              <h1 style={{ fontSize: 30, margin: 0 }}>Visão geral</h1>
              <span className="mut" style={{ fontSize: 13 }}>Atualiza sozinho a cada 20 s</span>
            </div>
            <GhostOverview rows={rows} pays={pays} refunds={refunds} users={users} settings={c} go={(t, f) => { setTab(t as Tab); if (f) setFilter(f) }} />
            <div className="card" style={{ marginTop: 18 }}>
              <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>Últimos pagamentos</h2>
              <PayTable list={pays.slice(0, 8)} uById={uById} onConfirm={(p) => upd('payments', p.id, { status: 'confirmado', confirmed_at: new Date().toISOString() }, 'Pagamento confirmado')} onReject={(p) => upd('payments', p.id, { status: 'recusado' }, 'Pagamento recusado')} />
            </div>
          </>
        ) : tab === 'clientes' ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
              <h1 style={{ fontSize: 30, margin: 0 }}>Clientes</h1>
              <button className="btn o s" onClick={() => csv('volti-clientes.csv', [['Nome', 'E-mail', 'CPF', 'Celular', 'Cidade', 'UF', 'Modelo', 'Ritmo', 'Preço', 'Pago', '%', 'Situação', 'Dias de atraso', 'Início'], ...rows.map((r) => [r.u?.name, r.u?.email, r.u?.cpf, r.u?.phone, r.u?.city, r.u?.uf, r.p.model, PF[r.p.freq].l, Number(r.p.price), r.st.paid.toFixed(2), r.st.pct, SIT[r.st.sit][1], Math.max(0, r.st.late), dt(r.p.created_at)])])}>Exportar CSV</button>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
              {(['todos', 'em dia', 'atraso', 'parou', 'reembolso', 'quitado', 'entregue', 'cancelado'] as const).map((k) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} style={{ padding: '7px 12px', minHeight: 36, fontSize: 13 }} onClick={() => setFilter(k)}>{k === 'todos' ? 'Todos' : SIT[k][1]}</button>)}
              <input className="f" style={{ width: 260, minHeight: 36, padding: '7px 12px' }} placeholder="Buscar nome, e-mail ou CPF" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="card scroll" style={{ padding: 8 }}>
              <table className="t"><thead><tr><th>Cliente</th><th>Modelo</th><th>Ritmo</th><th>Pago</th><th>Último pagamento</th><th>Situação</th></tr></thead><tbody>
                {shown.map((r) => (
                  <tr key={r.p.id}><td><b>{r.u?.name || '—'}</b><div className="mut" style={{ fontSize: 12 }}>{r.u?.email} · {r.u?.phone}</div></td><td>{r.p.model}</td><td>{brl(Number(r.p.installment))} {PF[r.p.freq].adj}</td>
                    <td style={{ minWidth: 150 }}><div className="bar" style={{ height: 6 }}><div style={{ height: 6, width: r.st.pct + '%' }} /></div><span className="mut" style={{ fontSize: 12 }}>{r.st.pct}% · {brl(r.st.paid)}</span></td>
                    <td>{r.st.lastPay ? dt(r.st.lastPay) : '—'}{r.st.late > 0 && r.p.status === 'ativo' ? <div style={{ color: 'var(--warn)', fontSize: 12 }}>{r.st.late} dias de atraso</div> : null}</td>
                    <td><Pill kind={SIT[r.st.sit][0]}>{SIT[r.st.sit][1]}</Pill></td></tr>
                ))}
                {!shown.length ? <tr><td colSpan={6} className="mut">Nenhum cliente aqui.</td></tr> : null}
              </tbody></table>
            </div>
            <p className="mut" style={{ fontSize: 13 }}>Clientes cadastrados sem plano: {users.filter((u) => u.role !== 'ghost' && !plans.some((p) => p.user_id === u.id)).length}</p>
          </>
        ) : tab === 'pagamentos' ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h1 style={{ fontSize: 30, margin: 0 }}>Pagamentos</h1>
              <button className="btn o s" onClick={() => csv('volti-pagamentos.csv', [['Data', 'Cliente', 'Valor', 'Forma', 'Status', 'Pedido Pagar.me'], ...pays.map((p) => [dt(p.created_at), uById[p.user_id]?.name || '', Number(p.amount).toFixed(2), METHOD[p.method] || p.method, p.status, (p as Payment & { gateway_order_id?: string }).gateway_order_id || ''])])}>Exportar CSV</button>
            </div>
            <p className="tx2" style={{ fontSize: 14, marginTop: 0 }}>Pix, boleto e cartão gerados pela Pagar.me se confirmam sozinhos. Pagamentos &quot;Pix (chave)&quot; você confere no extrato e confirma aqui.</p>
            <div className="card scroll" style={{ padding: 8 }}><PayTable list={pays} uById={uById} onConfirm={(p) => upd('payments', p.id, { status: 'confirmado', confirmed_at: new Date().toISOString() }, 'Pagamento confirmado')} onReject={(p) => upd('payments', p.id, { status: 'recusado' }, 'Pagamento recusado')} /></div>
          </>
        ) : tab === 'reembolsos' ? (
          <>
            <h1 style={{ fontSize: 30, margin: '0 0 16px' }}>Pedidos de reembolso</h1>
            <div className="card scroll" style={{ padding: 8 }}>
              <table className="t"><thead><tr><th>Data</th><th>Cliente</th><th>Pago</th><th>Taxa</th><th>Devolver</th><th>Chave Pix</th><th>Status</th><th /></tr></thead><tbody>
                {refunds.map((r) => (
                  <tr key={r.id}><td>{dt(r.created_at)}</td><td>{uById[r.user_id]?.name}</td><td>{brl(r.paid)}</td><td>{r.within7 ? '0 (7 dias)' : brl(r.fee)}</td><td><b style={{ color: 'var(--g)' }}>{brl(r.amount)}</b></td><td style={{ wordBreak: 'break-all' }}>{r.pix_key}</td>
                    <td><Pill kind={r.status === 'pago' ? 'p-ok' : r.status === 'recusado' ? 'p-gray' : 'p-warn'}>{r.status === 'pago' ? 'Pago' : r.status === 'recusado' ? 'Recusado' : 'Pendente'}</Pill></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{r.status === 'pendente' ? <><button className="btn s" onClick={async () => { await upd('refunds', r.id, { status: 'pago', paid_at: new Date().toISOString() }, 'Reembolso marcado como pago'); await upd('plans', r.plan_id, { status: 'cancelado' }, 'Plano cancelado') }}>Marcar pago</button> <button className="btn o s" onClick={async () => { await upd('refunds', r.id, { status: 'recusado' }, 'Pedido recusado'); await upd('plans', r.plan_id, { status: 'ativo' }, 'Plano reativado') }}>Recusar</button></> : null}</td></tr>
                ))}
                {!refunds.length ? <tr><td colSpan={8} className="mut">Nenhum pedido.</td></tr> : null}
              </tbody></table>
            </div>
          </>
        ) : tab === 'entregas' ? (
          <>
            <h1 style={{ fontSize: 30, margin: '0 0 16px' }}>Entregas</h1>
            <div className="card scroll" style={{ padding: 8 }}>
              <table className="t"><thead><tr><th>Cliente</th><th>Modelo</th><th>Endereço</th><th>Celular</th><th /></tr></thead><tbody>
                {toDeliver.map((r) => (
                  <tr key={r.p.id}><td><b>{r.u?.name}</b><div className="mut" style={{ fontSize: 12 }}>CPF {r.u?.cpf}</div></td><td>{r.p.model}</td><td>{r.u ? `${r.u.street}, ${r.u.number} · ${r.u.district} · ${r.u.city}/${r.u.uf} · CEP ${r.u.cep}` : ''}</td><td>{r.u?.phone}</td>
                    <td><button className="btn s" onClick={() => upd('plans', r.p.id, { status: 'entregue', delivered_at: new Date().toISOString() }, 'Marcado como entregue')}>Marcar entregue</button></td></tr>
                ))}
                {!toDeliver.length ? <tr><td colSpan={5} className="mut">Nenhum plano quitado aguardando entrega.</td></tr> : null}
              </tbody></table>
            </div>
          </>
        ) : tab === 'sorteio' ? (
          <>
            <h1 style={{ fontSize: 30, margin: '0 0 6px' }}>Sorteio do mês</h1>
            <p className="tx2" style={{ marginTop: 0 }}>Participa quem já pagou 50% ou mais e está em dia. A VOLTI paga o restante do plano do sorteado (o valor sai do caixa da empresa, não do dinheiro dos clientes).</p>
            {!c.spa_auth ? (
              <div className="card" style={{ borderColor: '#3A2A10' }}><b style={{ color: 'var(--warn)' }}>Sorteio desligado.</b><p className="tx2" style={{ marginBottom: 0 }}>Sorteio de prêmio precisa de autorização da Secretaria de Prêmios e Apostas (SPA/MF). Quando tiver o número do certificado, cadastre em Configurações e o sorteio liga sozinho, inclusive a frase na página inicial.</p></div>
            ) : drawThisMonth ? (
              <div className="card" style={{ borderColor: 'var(--gline)', background: 'var(--gbg)' }}><b>Sorteio de {mk} feito.</b> Sorteado: {drawThisMonth.user_name} ({drawThisMonth.model}), prêmio de {brl(Number(drawThisMonth.prize))} entre {drawThisMonth.participants} participantes.</div>
            ) : (
              <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <b>{elig.length} participante(s) em {mk}.</b>
                <button className="btn" disabled={!elig.length} onClick={async () => { const j = await drawApi({ action: 'pick' }); if (j) setPicked(j.plan_id) }}>Sortear agora</button>
                {picked ? (() => { const w = rows.find((r) => r.p.id === picked); return w ? <><span>Sorteado: <b style={{ color: 'var(--g)' }}>{w.u?.name}</b> · prêmio {brl(w.st.remaining)}</span><button className="btn s" onClick={async () => { if (await drawApi({ action: 'confirm', plan_id: picked })) { toast('Sorteio registrado'); setPicked(null); load() } }}>Confirmar resultado</button></> : null })() : null}
              </div>
            )}
            <div className="card scroll" style={{ padding: 8, marginTop: 16 }}>
              <table className="t"><thead><tr><th>Participante</th><th>Modelo</th><th>Pago</th><th>Falta (prêmio)</th></tr></thead><tbody>
                {elig.map((r) => <tr key={r.p.id}><td>{r.u?.name}</td><td>{r.p.model}</td><td>{r.st.pct}%</td><td>{brl(r.st.remaining)}</td></tr>)}
                {!elig.length ? <tr><td colSpan={4} className="mut">Ninguém com 50%+ em dia ainda.</td></tr> : null}
              </tbody></table>
            </div>
            {draws.length ? <div className="card" style={{ marginTop: 16 }}><h2 style={{ fontSize: 18, margin: '0 0 8px' }}>Sorteios anteriores</h2>{draws.map((d) => <div key={d.month} className="tx2" style={{ fontSize: 14 }}>{d.month}: {d.user_name} · {d.model} · {brl(Number(d.prize))}</div>)}</div> : null}
          </>
        ) : (
          <Config c={c} onSaved={() => { reloadSettings(); toast('Configurações salvas') }} />
        )}
      </main>
      {node}
    </div>
  )
}

function PayTable({ list, uById, onConfirm, onReject }: { list: Payment[]; uById: Record<string, Profile>; onConfirm: (p: Payment) => void; onReject: (p: Payment) => void }) {
  return (
    <table className="t"><thead><tr><th>Data</th><th>Cliente</th><th>Valor</th><th>Forma</th><th>Status</th><th /></tr></thead><tbody>
      {list.map((p) => (
        <tr key={p.id}><td>{new Date(p.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td><td>{uById[p.user_id]?.name || '—'}</td><td><b>{brl(Number(p.amount))}</b></td><td>{METHOD[p.method] || p.method}</td>
          <td><Pill kind={(PST[p.status] || PST.pendente)[0]}>{(PST[p.status] || PST.pendente)[1]}</Pill></td>
          <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>{p.status === 'pendente' ? <><button className="btn s" onClick={() => onConfirm(p)}>Confirmar</button> <button className="btn o s" onClick={() => onReject(p)}>Recusar</button></> : null}</td></tr>
      ))}
      {!list.length ? <tr><td colSpan={6} className="mut">Nenhum pagamento ainda.</td></tr> : null}
    </tbody></table>
  )
}

function Config({ c, onSaved }: { c: ReturnType<typeof useSettings>['settings']; onSaved: () => void }) {
  const [v, setV] = useState({ pix_key: c.pix_key, pix_name: c.pix_name, cancel_fee_pct: String(c.cancel_fee_pct), delivery_days: String(c.delivery_days), spa_auth: c.spa_auth })
  const [models, setModels] = useState<Model[]>(c.models)
  const [err, setErr] = useState('')
  useEffect(() => { setV({ pix_key: c.pix_key, pix_name: c.pix_name, cancel_fee_pct: String(c.cancel_fee_pct), delivery_days: String(c.delivery_days), spa_auth: c.spa_auth }); setModels(c.models) }, [c])
  async function save() {
    setErr('')
    const clean = models.map((m) => ({ ...m, name: m.name.trim(), price: toPrice(m.price) }))
    if (!clean.length) return setErr('Deixe pelo menos um aparelho.')
    if (clean.some((m) => !m.name || !(m.price > 0))) return setErr('Todo aparelho precisa de nome e preço maior que zero.')
    const { error } = await sb().from('settings').update({ pix_key: v.pix_key.trim(), pix_name: v.pix_name.trim(), cancel_fee_pct: Number(v.cancel_fee_pct) || 0, delivery_days: Number(v.delivery_days) || 5, spa_auth: v.spa_auth.trim(), models: clean }).eq('id', 1)
    if (error) setErr(error.message); else onSaved()
  }
  const f = (k: keyof typeof v, label: string, hint?: string) => (
    <div><label className="l" htmlFor={k}>{label}</label><input id={k} className="f" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />{hint ? <div className="mut" style={{ fontSize: 12, marginTop: 4 }}>{hint}</div> : null}</div>
  )
  return (
    <div style={{ maxWidth: 760 }}>
      <h1 style={{ fontSize: 30, margin: '0 0 16px' }}>Configurações</h1>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="grid2">{f('pix_key', 'Chave Pix (modo manual)', 'Usada só enquanto a Pagar.me não estiver ligada.')}{f('pix_name', 'Nome do recebedor')}</div>
        <div className="grid2">{f('cancel_fee_pct', 'Taxa de cancelamento após 7 dias (%)')}{f('delivery_days', 'Prazo para iniciar a entrega (dias úteis)')}</div>
        {f('spa_auth', 'Nº do certificado SPA/MF do sorteio', 'Deixe vazio para manter o sorteio desligado.')}
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <h2 style={{ fontSize: 18, margin: '0 0 10px' }}>Modelos e preços</h2>
        <p className="mut" style={{ fontSize: 13, marginTop: 0 }}>Mudar o preço vale só para planos novos. Quem já tem plano fica com o preço travado.</p>
        <ModelEditor models={models} setModels={setModels} />
      </div>
      {err ? <div className="err">{err}</div> : null}
      <button className="btn" style={{ marginTop: 16 }} onClick={save}>Salvar</button>
    </div>
  )
}

function toPrice(v: unknown) {
  const t = String(v ?? '').trim()
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}

const PHOTOS: [string, string][] = [['/img/iphone-azul.webp', 'Azul'], ['/img/iphone-titanio.webp', 'Titânio'], ['/img/iphone-preto.webp', 'Preto'], ['/img/iphone-roxo.webp', 'Roxo'], ['/img/iphone-18-vinho.webp', 'iPhone 18 Pro'], ['/img/iphone-15-pro-max.webp', 'iPhone 15 Pro Max'], ['/img/iphone-14-pro-max.webp', 'iPhone 14 Pro Max'], ['/img/iphone-16-pro-max.webp', 'iPhone 16 Pro Max'], ['/img/iphone-17-pro-max.webp', 'iPhone 17 Pro Max']]

function ModelEditor({ models, setModels }: { models: Model[]; setModels: (m: Model[]) => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState('')
  const set = (i: number, patch: Partial<Model>) => setModels(models.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  function add() {
    setModels([...models, { id: 'm' + Date.now().toString(36), name: '', price: 0, photo: PHOTOS[0][0] }])
  }
  function remove(i: number) {
    if (models.length <= 1) { setErr('Deixe pelo menos um aparelho.'); return }
    if (!confirm(`Tirar "${models[i].name || 'este aparelho'}" do site? Quem já tem plano dele continua normal.`)) return
    setModels(models.filter((_, j) => j !== i))
  }
  function move(i: number, d: number) {
    const j = i + d; if (j < 0 || j >= models.length) return
    const n = [...models]; [n[i], n[j]] = [n[j], n[i]]; setModels(n)
  }
  async function upload(i: number, file?: File) {
    if (!file) return
    setErr('')
    if (file.size > 3 * 1024 * 1024) { setErr('A foto precisa ter até 3 MB.'); return }
    setBusy(models[i].id)
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '')
    const path = `${models[i].id}-${Date.now()}.${ext}`
    const { error } = await sb().storage.from('fotos').upload(path, file, { upsert: true, contentType: file.type })
    setBusy(null)
    if (error) { setErr('Não consegui enviar a foto: ' + error.message); return }
    set(i, { photo: sb().storage.from('fotos').getPublicUrl(path).data.publicUrl })
  }
  return (
    <div>
      {models.map((m, i) => (
        <div key={m.id} style={{ display: 'flex', gap: 14, alignItems: 'center', border: '1px solid var(--line)', borderRadius: 14, padding: 12, marginBottom: 10 }}>
          <div style={{ width: 64, height: 80, background: '#151815', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {m.photo ? <img src={m.photo} alt="" style={{ maxHeight: 72, maxWidth: 56 }} /> : <span className="mut" style={{ fontSize: 11 }}>sem foto</span>}
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)', gap: 8 }}>
              <input className="f" aria-label="Nome do aparelho" placeholder="Ex.: iPhone 17 · 256 GB" value={m.name} onChange={(e) => set(i, { name: e.target.value })} />
              <input className="f" aria-label="Preço em reais" placeholder="Preço (R$)" inputMode="decimal" value={m.price ? String(m.price) : ''} onChange={(e) => set(i, { price: e.target.value.replace(/[^\d,.]/g, '') as unknown as number })} />
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
              <span className="mut">Foto:</span>
              {PHOTOS.map(([src, l]) => <button key={src} type="button" className={'chip' + (m.photo === src ? ' on' : '')} style={{ padding: '5px 10px', minHeight: 30, fontSize: 12 }} onClick={() => set(i, { photo: src })}>{l}</button>)}
              <label className="chip" style={{ padding: '5px 10px', minHeight: 30, fontSize: 12, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                {busy === m.id ? 'Enviando…' : 'Enviar foto do computador'}
                <input type="file" accept="image/png,image/jpeg,image/webp" style={{ display: 'none' }} onChange={(e) => upload(i, e.target.files?.[0])} />
              </label>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button type="button" className="btn o s" aria-label="Subir" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
            <button type="button" className="btn o s" aria-label="Descer" onClick={() => move(i, 1)} disabled={i === models.length - 1}>↓</button>
          </div>
          <button type="button" className="btn d s" onClick={() => remove(i)}>Remover</button>
        </div>
      ))}
      {err ? <div className="err">{err}</div> : null}
      <button type="button" className="btn o" style={{ marginTop: 6 }} onClick={add}>+ Adicionar aparelho</button>
      <p className="mut" style={{ fontSize: 12, margin: '8px 0 0' }}>Depois de adicionar ou mudar, clique em Salvar lá embaixo. A ordem aqui é a ordem que aparece no site.</p>
    </div>
  )
}

function ClientLink({ toast }: { toast: (m: string) => void }) {
  const [url, setUrl] = useState('')
  useEffect(() => { setUrl(window.location.origin) }, [])
  const msg = `Conheça a VOLTI: escolha seu iPhone, trave o preço e pague por dia, semana ou mês, sem juros. Crie sua conta grátis: ${url}/cadastro`
  async function copy() { try { await navigator.clipboard.writeText(url) ; toast('Link copiado') } catch { toast('Copie o link manualmente') } }
  return (
    <div style={{ marginTop: 24, border: '1px solid var(--gline)', background: 'var(--gbg)', borderRadius: 14, padding: 14 }}>
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, color: 'var(--g)' }}>LINK PARA CLIENTES</div>
      <div style={{ fontSize: 13, margin: '6px 0 10px', wordBreak: 'break-all' }}>{url.replace(/^https?:\/\//, '')}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button className="btn s" onClick={copy}>Copiar link</button>
        <a className="btn o s" style={{ textAlign: 'center' }} href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">Mandar no WhatsApp</a>
        <a className="btn o s" style={{ textAlign: 'center' }} href="/" target="_blank" rel="noreferrer">Ver site do cliente</a>
      </div>
    </div>
  )
}
