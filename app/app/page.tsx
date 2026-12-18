'use client'
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { sb } from '@/lib/supabase'
import { Logo, Pill, useSettings, useToast } from '@/components/ui'
import { PayView } from '@/components/PayBox'
import { DAY, PF, SIT, brl, brl0, dt, fmtDur, isFreq, planCalc, planStats, type Freq, type Payment, type Plan, type Settings } from '@/lib/plan'

type Profile = { id: string; name: string; email: string; role: string }
type Refund = { id: string; plan_id: string; amount: number; fee: number; status: string; created_at: string }
type Draw = { month: string; plan_id: string; user_name: string; model: string }
const METHOD: Record<string, string> = { pix: 'Pix', boleto: 'Boleto', cartao: 'Cartão', manual: 'Pix (chave)', sorteio: 'Sorteio do mês' }
const PST: Record<string, [string, string]> = { pendente: ['p-warn', 'Aguardando'], confirmado: ['p-ok', 'Confirmado'], recusado: ['p-bad', 'Recusado'], expirado: ['p-gray', 'Expirado'] }

async function api(path: string, body: unknown) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Erro, tente de novo.')
  return j
}

function Dashboard() {
  const router = useRouter()
  const q = useSearchParams()
  const { settings: c } = useSettings()
  const { toast, node } = useToast()
  const [me, setMe] = useState<Profile | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])
  const [pays, setPays] = useState<Payment[]>([])
  const [refunds, setRefunds] = useState<Refund[]>([])
  const [draws, setDraws] = useState<Draw[]>([])
  const [loaded, setLoaded] = useState(false)
  const [view, setView] = useState<Payment | null>(null)

  const load = useCallback(async () => {
    const { data: u } = await sb().auth.getUser()
    if (!u.user) { router.replace('/entrar'); return }
    const [p, pl, py, rf, dr] = await Promise.all([
      sb().from('profiles').select('id,name,email,role').eq('id', u.user.id).single(),
      sb().from('plans').select('*').eq('user_id', u.user.id).order('created_at', { ascending: false }),
      sb().from('payments').select('*').eq('user_id', u.user.id).order('created_at', { ascending: false }),
      sb().from('refunds').select('*').eq('user_id', u.user.id),
      sb().from('draws').select('month,plan_id,user_name,model').order('month', { ascending: false }).limit(6),
    ])
    setMe(p.data as Profile); setPlans((pl.data || []) as Plan[]); setPays((py.data || []) as Payment[]); setRefunds((rf.data || []) as Refund[]); setDraws((dr.data || []) as Draw[])
    setLoaded(true)
  }, [router])
  useEffect(() => { load() }, [load])

  // Enquanto houver cobrança aguardando, confere a cada 8 s se já foi paga
  const hasPending = pays.some((p) => p.status === 'pendente' && p.method !== 'manual')
  useEffect(() => {
    if (!hasPending) return
    const t = setInterval(load, 8000)
    return () => clearInterval(t)
  }, [hasPending, load])
  useEffect(() => { if (view) { const u = pays.find((p) => p.id === view.id); if (u && u.status !== view.status) setView(u) } }, [pays, view])
  useEffect(() => { if (q.get('pago')) toast('Pagamento recebido. A confirmação aparece aqui em instantes.') }, [q, toast])

  const plan = plans.find((p) => p.status === 'ativo' || p.status === 'cancelamento' || p.status === 'entregue') || null
  const st = useMemo(() => (plan ? planStats(plan, pays) : null), [plan, pays])

  async function logout() { await sb().auth.signOut(); router.replace('/'); router.refresh() }

  if (loaded && !me) return <div className="wrap" style={{ padding: 60 }}><p className="tx2">Não foi possível carregar sua conta agora. Atualize a página em instantes.</p></div>
  if (!loaded || !me) return <div className="wrap" style={{ padding: 60 }}><span className="mut">Carregando…</span></div>

  return (
    <div>
      <header style={{ borderBottom: '1px solid var(--line)' }}>
        <div className="wrap" style={{ paddingTop: 18, paddingBottom: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <Logo />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {me.role === 'ghost' ? <Link className="btn s" href="/ghost">Painel Ghost</Link> : null}
            <span className="tx2" style={{ fontSize: 14 }}>Olá, {me.name.split(' ')[0] || 'cliente'}</span>
            <button className="btn o s" onClick={logout}>Sair</button>
          </div>
        </div>
      </header>
      <main className="wrap" style={{ paddingTop: 32, paddingBottom: 60 }}>
        {!plan ? <PlanPicker c={c} onDone={(m) => { toast(m); load() }} initial={{ m: q.get('m'), f: q.get('f'), n: q.get('n') }} /> : (
          <PlanView c={c} plan={plan} st={st!} pays={pays.filter((p) => p.plan_id === plan.id)} refund={refunds.find((r) => r.plan_id === plan.id)} draws={draws} onView={setView} onChange={load} toast={toast} />
        )}
      </main>
      {view ? <PayView p={view} settings={c} onClose={() => setView(null)} toast={toast} /> : null}
      {node}
    </div>
  )

}

function PlanPicker({ c, onDone, initial }: { c: Settings; onDone: (m: string) => void; initial: { m: string | null; f: string | null; n: string | null } }) {
  const f0: Freq = isFreq(initial.f) ? initial.f : 's'
  const [m, setM] = useState(initial.m && c.models.some((x) => x.id === initial.m) ? initial.m : c.models[0].id)
  const [f, setF] = useState<Freq>(f0)
  const [n, setN] = useState(PF[f0].terms.includes(Number(initial.n)) ? Number(initial.n) : PF[f0].terms[1])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const model = c.models.find((x) => x.id === m) || c.models[0]
  const r = planCalc(model.price, f, n)
  async function create() {
    setBusy(true); setErr('')
    try { await api('/api/plan', { model_id: model.id, freq: f, n }); onDone('Plano criado! Faça seu primeiro pagamento quando quiser.') } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  return (
    <div>
      <h1 style={{ fontSize: 36, margin: '0 0 6px' }}>Escolha seu plano</h1>
      <p className="tx2" style={{ margin: '0 0 24px' }}>O preço fica travado assim que você confirmar.</p>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${c.models.length},minmax(0,1fr))`, gap: 12 }}>
        {c.models.map((y) => (
          <button key={y.id} onClick={() => setM(y.id)} style={{ background: y.id === m ? 'var(--gbg)' : 'var(--card)', border: y.id === m ? '2px solid var(--g)' : '1px solid var(--line2)', borderRadius: 18, padding: 16, textAlign: 'left', color: 'var(--tx)' }}>
            {y.photo ? <img src={y.photo} alt="" style={{ height: 100, display: 'block', margin: '0 auto 10px' }} /> : null}
            <b>{y.name}</b><div className="sg" style={{ fontSize: 18, fontWeight: 700, color: y.id === m ? 'var(--g)' : undefined }}>{brl0(y.price)}</div>
          </button>
        ))}
      </div>
      <div className="card" style={{ marginTop: 18, display: 'flex', gap: 32, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 380px' }}>
          <label className="l">Como prefere pagar?</label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{(['d', 's', 'm'] as Freq[]).map((k) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => { setF(k); setN(PF[k].terms[1]) }}>{PF[k].l}</button>)}</div>
          <label className="l" style={{ marginTop: 18 }}>Em quanto tempo?</label>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{PF[f].terms.map((t, i) => <button key={t} className={'chip' + (n === t ? ' on' : '')} onClick={() => setN(t)}>{t} {PF[f].unit} · {PF[f].tl[i]}</button>)}</div>
        </div>
        <div style={{ flex: '1 1 300px', background: 'var(--g)', color: '#0A0B0A', borderRadius: 18, padding: 22 }}>
          <div style={{ fontSize: 14, opacity: 0.75 }}>{model.name}</div>
          <div className="sg" style={{ fontSize: 40, fontWeight: 700 }}>{brl(r.inst)} <span style={{ fontSize: 18 }}>{PF[f].adj}</span></div>
          <div style={{ fontWeight: 600 }}>Pronto em {fmtDur(r.days)} · adiante quando quiser</div>
          <button className="btn" disabled={busy} onClick={create} style={{ background: '#0A0B0A', color: 'var(--g)', width: '100%', marginTop: 16 }}>{busy ? 'Criando…' : 'Confirmar plano'}</button>
          {err ? <div className="err" style={{ color: '#5A0000' }}>{err}</div> : null}
        </div>
      </div>
      <p className="mut" style={{ fontSize: 13, marginTop: 14 }}>Sem cobrança agora. Desistiu em até 7 dias? Devolvemos 100%. Depois disso, taxa de cancelamento de {c.cancel_fee_pct}% sobre o que foi pago.</p>
    </div>
  )
}

function PlanView({ c, plan, st, pays, refund, draws, onView, onChange, toast }: { c: Settings; plan: Plan; st: ReturnType<typeof planStats>; pays: Payment[]; refund?: Refund; draws: Draw[]; onView: (p: Payment) => void; onChange: () => void; toast: (m: string) => void }) {
  const pf = PF[plan.freq]
  const inst = Number(plan.installment)
  const opts = Array.from(new Set([Math.min(inst, st.remaining), 5, 10, 20].filter((x) => x >= 5 && x <= st.remaining + 0.01).map((x) => Math.round(x * 100) / 100)))
  const [amt, setAmt] = useState<number>(opts[0] || st.remaining)
  const [other, setOther] = useState('')
  const [method, setMethod] = useState<'pix' | 'boleto' | 'cartao'>('pix')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [cancel, setCancel] = useState(false)
  const value = other ? Number(other.replace(',', '.')) : amt
  const active = plan.status === 'ativo' && st.sit !== 'quitado'
  const left = st.remaining > 0 ? Math.ceil(st.remaining / inst) * pf.days : 0
  const won = draws.find((d) => d.plan_id === plan.id)

  async function pay() {
    setErr(''); setBusy(true)
    try { const j = await api('/api/pay', { plan_id: plan.id, amount: value, method }); setOther(''); onChange(); onView(j.payment as Payment) } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 20, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="card" style={{ padding: 28 }}>
          <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
            {c.models.find((x) => x.id === plan.model_id)?.photo ? <img src={c.models.find((x) => x.id === plan.model_id)!.photo} alt="" style={{ height: 120 }} /> : null}
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}><span className="mut" style={{ fontSize: 13 }}>Meu objetivo</span><Pill kind={SIT[st.sit][0]}>{SIT[st.sit][1]}</Pill></div>
              <h1 style={{ fontSize: 30, margin: '4px 0 14px' }}>{plan.model}</h1>
              <div className="bar"><div style={{ width: st.pct + '%' }} /></div>
              <div className="tx2" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginTop: 8 }}><span><b style={{ color: 'var(--g)' }}>{st.pct}%</b> · {brl(st.paid)} de {brl(Number(plan.price))}</span><span>faltam {brl(st.remaining)}</span></div>
            </div>
          </div>
          <div className="grid3" style={{ marginTop: 22, gap: 12 }}>
            <div className="card" style={{ padding: 14 }}><div className="mut" style={{ fontSize: 12 }}>Parcela</div><b>{brl(inst)} {pf.adj}</b></div>
            <div className="card" style={{ padding: 14 }}><div className="mut" style={{ fontSize: 12 }}>Próximo pagamento</div><b>{active ? dt(st.nextDue) : '—'}</b></div>
            <div className="card" style={{ padding: 14 }}><div className="mut" style={{ fontSize: 12 }}>Previsão de quitação</div><b>{active ? dt(Date.now() + left * DAY) : '—'}</b></div>
          </div>
          {st.pending > 0 ? <p className="tx2" style={{ fontSize: 14, margin: '14px 0 0' }}>{brl(st.pending)} aguardando confirmação.</p> : null}
        </div>

        {plan.status === 'cancelamento' ? (
          <div className="card" style={{ borderColor: '#4A2222' }}><h2 style={{ fontSize: 20, margin: 0 }}>Cancelamento solicitado</h2><p className="tx2" style={{ marginBottom: 0 }}>{refund ? `Você vai receber ${brl(refund.amount)} por Pix (taxa de ${brl(refund.fee)}). Status: ${refund.status === 'pago' ? 'pago' : 'em análise'}.` : 'Em análise.'}</p></div>
        ) : st.sit === 'quitado' || plan.status === 'entregue' ? (
          <div className="card" style={{ borderColor: 'var(--gline)', background: 'var(--gbg)' }}><h2 style={{ fontSize: 22, margin: 0 }}>{plan.status === 'entregue' ? 'iPhone entregue. Aproveite!' : 'Parabéns, você completou 100%!'}</h2><p className="tx2" style={{ marginBottom: 0 }}>{plan.status === 'entregue' ? `Entregue em ${dt(plan.delivered_at)}.` : `O envio do seu ${plan.model} começa em até ${c.delivery_days} dias úteis. Vamos falar com você pelo celular do cadastro.`}</p></div>
        ) : (
          <div className="card" style={{ padding: 28 }}>
            <h2 style={{ fontSize: 22, margin: '0 0 4px' }}>Pagar ou adiantar</h2>
            <p className="tx2" style={{ margin: '0 0 16px', fontSize: 14 }}>Pague a parcela ou adiante qualquer valor a partir de R$ 5. Cada adiantamento encurta seu prazo.</p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {opts.map((o, i) => <button key={o} className={'chip' + (!other && amt === o ? ' on' : '')} onClick={() => { setAmt(o); setOther('') }}>{i === 0 && o === Math.min(inst, st.remaining) ? `Parcela ${brl(o)}` : `+ ${brl0(o)}`}</button>)}
              <input className="f" style={{ width: 160 }} inputMode="decimal" placeholder="Outro valor" value={other} onChange={(e) => setOther(e.target.value.replace(/[^\d,.]/g, ''))} aria-label="Outro valor" />
            </div>
            <label className="l" style={{ marginTop: 18 }}>Forma de pagamento</label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {([['pix', 'Pix (QR Code)'], ['boleto', 'Boleto'], ['cartao', 'Cartão de crédito']] as const).map(([k, l]) => <button key={k} className={'chip' + (method === k ? ' on' : '')} onClick={() => setMethod(k)}>{l}</button>)}
            </div>
            {method === 'boleto' ? <p className="mut" style={{ fontSize: 13, margin: '8px 0 0' }}>Boleto a partir de R$ 20 e compensa em até 3 dias úteis.</p> : null}
            {err ? <div className="err" role="alert">{err}</div> : null}
            <button className="btn" disabled={busy || !(value >= 5)} onClick={pay} style={{ width: '100%', marginTop: 18, padding: 16, fontSize: 16 }}>{busy ? 'Gerando…' : value >= 5 ? `Gerar pagamento de ${brl(value)}` : 'Valor mínimo R$ 5'}</button>
          </div>
        )}

        <div className="card">
          <h2 style={{ fontSize: 20, margin: '0 0 10px' }}>Histórico</h2>
          {pays.length ? (
            <div className="scroll"><table className="t"><thead><tr><th>Data</th><th>Valor</th><th>Forma</th><th>Status</th><th /></tr></thead><tbody>
              {pays.map((p) => (
                <tr key={p.id}><td>{dt(p.created_at)}</td><td><b>{brl(Number(p.amount))}</b></td><td>{METHOD[p.method] || p.method}</td><td><Pill kind={(PST[p.status] || PST.pendente)[0]}>{(PST[p.status] || PST.pendente)[1]}</Pill></td>
                  <td style={{ textAlign: 'right' }}>{p.status === 'pendente' ? <button className="btn o s" onClick={() => onView(p)}>Ver</button> : null}</td></tr>
              ))}
            </tbody></table></div>
          ) : <p className="mut" style={{ margin: 0 }}>Nenhum pagamento ainda.</p>}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {c.spa_auth ? (
          <div className="card" style={{ borderColor: st.eligible ? 'var(--gline)' : undefined, background: st.eligible ? 'var(--gbg)' : undefined }}>
            <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>Sorteio do mês</h2>
            {won ? <p style={{ color: 'var(--g)', fontWeight: 700 }}>Você foi sorteado em {won.month}! A VOLTI pagou o restante do seu iPhone.</p>
              : st.eligible ? <p className="tx2" style={{ margin: 0 }}>Você está participando! Quem tem 50% ou mais pago e está em dia concorre: a VOLTI paga o restante do iPhone do sorteado.</p>
              : <p className="tx2" style={{ margin: 0 }}>{st.pct < 50 ? `Faltam ${brl(Math.max(0, Number(plan.price) / 2 - st.paid))} para você chegar a 50% e entrar no sorteio.` : 'Coloque os pagamentos em dia para voltar a participar.'}</p>}
            <p className="mut" style={{ fontSize: 12, margin: '10px 0 0' }}>Certificado SPA/MF nº {c.spa_auth}</p>
          </div>
        ) : null}
        <div className="card">
          <h2 style={{ fontSize: 20, margin: '0 0 6px' }}>Seu plano</h2>
          <div className="tx2" style={{ fontSize: 14, lineHeight: 1.8 }}>
            <div>Início: {dt(plan.created_at)}</div><div>Ritmo: {pf.l} · {plan.n} {pf.unit}</div><div>Preço travado: {brl(Number(plan.price))}</div>
          </div>
        </div>
        {plan.status === 'ativo' && st.sit !== 'quitado' ? (
          <div className="card">
            <h2 style={{ fontSize: 18, margin: '0 0 6px' }}>Quer desistir?</h2>
            <p className="tx2" style={{ fontSize: 14, margin: '0 0 12px' }}>Até 7 dias do início devolvemos 100%. Depois, a taxa é de {c.cancel_fee_pct}% sobre o que você pagou.</p>
            <button className="btn d s" onClick={() => setCancel(true)}>Pedir cancelamento e reembolso</button>
          </div>
        ) : null}
      </div>
      {cancel ? <CancelModal c={c} plan={plan} st={st} onClose={() => setCancel(false)} onDone={() => { setCancel(false); toast('Pedido enviado.'); onChange() }} /> : null}
    </div>
  )
}

function CancelModal({ c, plan, st, onClose, onDone }: { c: Settings; plan: Plan; st: ReturnType<typeof planStats>; onClose: () => void; onDone: () => void }) {
  const [key, setKey] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const cash = st.pays.filter((p) => p.status === 'confirmado' && p.method !== 'sorteio').reduce((a, p) => a + Number(p.amount), 0)
  const within7 = Date.now() - new Date(plan.created_at).getTime() <= 7 * DAY
  const fee = within7 ? 0 : Math.round(cash * c.cancel_fee_pct) / 100
  async function go() {
    setBusy(true); setErr('')
    try { await api('/api/refund', { plan_id: plan.id, pix_key: key }); onDone() } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Cancelamento">
      <div className="card">
        <h2 style={{ margin: '0 0 10px', fontSize: 22 }}>Cancelar plano</h2>
        <div className="tx2" style={{ fontSize: 14, lineHeight: 1.8 }}>
          <div>Você pagou: <b style={{ color: 'var(--tx)' }}>{brl(cash)}</b></div>
          <div>Taxa: <b style={{ color: 'var(--tx)' }}>{within7 ? 'nenhuma (dentro de 7 dias)' : `${brl(fee)} (${c.cancel_fee_pct}%)`}</b></div>
          <div>Você recebe: <b style={{ color: 'var(--g)' }}>{brl(cash - fee)}</b> por Pix</div>
        </div>
        <label className="l" htmlFor="pk" style={{ marginTop: 14 }}>Sua chave Pix para receber</label>
        <input id="pk" className="f" value={key} onChange={(e) => setKey(e.target.value)} />
        {err ? <div className="err" role="alert">{err}</div> : null}
        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}><button className="btn o" style={{ flex: 1 }} onClick={onClose}>Voltar</button><button className="btn d" style={{ flex: 1 }} disabled={busy} onClick={go}>Confirmar cancelamento</button></div>
      </div>
    </div>
  )
}

export default function Page() {
  return <Suspense><Dashboard /></Suspense>
}
