'use client'
import { useState } from 'react'
import { brl, brl0, monthKey, type Payment, type Plan, type Settings, type Sit, type planStats } from '@/lib/plan'

type Row = { p: Plan; u?: { id: string; name: string; phone: string }; st: ReturnType<typeof planStats> }
type Refund = { status: string; amount: number }
type Go = (tab: string, filter?: Sit | 'todos') => void

// Cores de status (com rótulo e ícone sempre ao lado, nunca só a cor)
const ST = { good: '#0aac23', warn: '#fbb315', serious: '#f18a59', crit: '#dc3c3d', gray: '#6B746C' }
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function GhostOverview({ rows, pays, refunds, users, settings, go }: { rows: Row[]; pays: Payment[]; refunds: Refund[]; users: { id: string; role: string; created_at: string }[]; settings: Settings; go: Go }) {
  const DAY = 86400000
  const cash = pays.filter((p) => p.status === 'confirmado' && p.method !== 'sorteio')
  const when = (p: Payment) => new Date(p.confirmed_at || p.created_at)
  const mk = monthKey()
  const monthIn = cash.filter((p) => monthKey(when(p)) === mk).reduce((a, p) => a + Number(p.amount), 0)
  const prevKey = monthKey(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1))
  const prevIn = cash.filter((p) => monthKey(when(p)) === prevKey).reduce((a, p) => a + Number(p.amount), 0)
  const total = cash.reduce((a, p) => a + Number(p.amount), 0)
  const active = rows.filter((r) => r.p.status === 'ativo')
  const cnt = (s: Sit) => rows.filter((r) => r.st.sit === s).length
  const late = rows.filter((r) => r.st.sit === 'atraso').sort((a, b) => b.st.late - a.st.late)
  const stopped = rows.filter((r) => r.st.sit === 'parou')
  const inad = active.length ? Math.round(((late.length + stopped.length) / active.length) * 100) : 0
  const toReceive = active.reduce((a, r) => a + r.st.remaining, 0)
  const clients = users.filter((u) => u.role !== 'ghost')
  const noPlan = clients.filter((u) => !rows.some((r) => r.p.user_id === u.id))
  const pendOld = pays.filter((p) => p.status === 'pendente' && Date.now() - new Date(p.created_at).getTime() > DAY)
  const pendRef = refunds.filter((r) => r.status === 'pendente')
  const deliver = rows.filter((r) => r.st.sit === 'quitado')
  const nearDraw = active.filter((r) => r.st.pct >= 40 && r.st.pct < 50 && r.st.sit === 'em dia')
  const noFirstPay = active.filter((r) => r.st.paid === 0 && Date.now() - new Date(r.p.created_at).getTime() > 3 * DAY)

  // Recebido por mês (últimos 6 meses)
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(new Date().getFullYear(), new Date().getMonth() - 5 + i, 1); return { k: monthKey(d), l: MES[d.getMonth()] } })
  const byMonth = months.map((m) => ({ ...m, v: cash.filter((p) => monthKey(when(p)) === m.k).reduce((a, p) => a + Number(p.amount), 0), n: cash.filter((p) => monthKey(when(p)) === m.k).length }))

  // Alertas
  type Alert = { lvl: 'crit' | 'warn' | 'info'; t: string; d: string; act?: () => void; btn?: string }
  const alerts: Alert[] = []
  if (!settings.pix_key) alerts.push({ lvl: 'crit', t: 'Chave Pix não cadastrada', d: 'Sem ela o cliente não tem onde pagar enquanto a Pagar.me não estiver ligada.', act: () => go('config'), btn: 'Cadastrar' })
  if (stopped.length) alerts.push({ lvl: 'crit', t: `${stopped.length} cliente(s) pararam de pagar`, d: 'Mais de 60 dias sem pagamento. Vale um contato antes de virar pedido de reembolso.', act: () => go('clientes', 'parou'), btn: 'Ver lista' })
  if (pendRef.length) alerts.push({ lvl: 'crit', t: `${pendRef.length} pedido(s) de reembolso esperando`, d: `Total a devolver: ${brl(pendRef.reduce((a, r) => a + Number(r.amount), 0))}.`, act: () => go('reembolsos'), btn: 'Resolver' })
  if (late.length) alerts.push({ lvl: 'warn', t: `${late.length} cliente(s) em atraso`, d: late.slice(0, 3).map((r) => `${(r.u?.name || 'Cliente').split(' ')[0]} (${r.st.late} dia${r.st.late > 1 ? 's' : ''})`).join(', ') + (late.length > 3 ? ` e mais ${late.length - 3}` : ''), act: () => go('clientes', 'atraso'), btn: 'Ver lista' })
  if (pendOld.length) alerts.push({ lvl: 'warn', t: `${pendOld.length} pagamento(s) aguardando há mais de 1 dia`, d: 'Confira no extrato e confirme ou recuse.', act: () => go('pagamentos'), btn: 'Conferir' })
  if (deliver.length) alerts.push({ lvl: 'warn', t: `${deliver.length} iPhone(s) para entregar`, d: `Prazo prometido: até ${settings.delivery_days} dias úteis depois de quitar.`, act: () => go('entregas'), btn: 'Ver entregas' })
  if (noFirstPay.length) alerts.push({ lvl: 'info', t: `${noFirstPay.length} plano(s) sem o primeiro pagamento`, d: 'Criaram o plano há mais de 3 dias e ainda não pagaram nada.', act: () => go('clientes', 'todos'), btn: 'Ver clientes' })
  if (nearDraw.length) alerts.push({ lvl: 'info', t: `${nearDraw.length} cliente(s) perto de 50%`, d: 'Faltam poucos pagamentos para entrarem no sorteio do mês. Bom momento para incentivar.', act: () => go('clientes', 'em dia'), btn: 'Ver' })
  if (noPlan.length) alerts.push({ lvl: 'info', t: `${noPlan.length} cadastro(s) sem plano`, d: 'Criaram conta mas não escolheram o iPhone. Bom público para um contato.' })

  const delta = prevIn > 0 ? Math.round(((monthIn - prevIn) / prevIn) * 100) : null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="kpi">
        <Kpi l="Recebido no mês" v={brl(monthIn)} sub={delta === null ? 'primeiro mês com dados' : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs mês passado`} subColor={delta === null ? undefined : delta >= 0 ? ST.good : ST.crit} />
        <Kpi l="Recebido total" v={brl(total)} sub={`${cash.length} pagamento(s)`} />
        <Kpi l="A receber dos planos ativos" v={brl0(toReceive)} sub={`${active.length} plano(s) ativo(s)`} />
        <Kpi l="Inadimplência" v={inad + '%'} sub={`${late.length + stopped.length} de ${active.length} plano(s)`} subColor={inad >= 20 ? ST.crit : inad >= 10 ? ST.warn : undefined} />
        <Kpi l="Clientes" v={String(clients.length)} sub={`${noPlan.length} sem plano`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 18 }}>
        <MonthChart data={byMonth} />
        <div className="card">
          <h2 style={{ fontSize: 18, margin: '0 0 4px' }}>Alertas</h2>
          <p className="mut" style={{ fontSize: 13, margin: '0 0 12px' }}>{alerts.length ? 'O que precisa da sua atenção agora.' : ''}</p>
          {alerts.length ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 330, overflowY: 'auto' }}>
              {alerts.map((a, i) => (
                <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 12px', borderRadius: 12, background: '#0E100E', border: '1px solid var(--line)', borderLeft: `3px solid ${a.lvl === 'crit' ? ST.crit : a.lvl === 'warn' ? ST.warn : '#7DB8FF'}` }}>
                  <AlertIcon lvl={a.lvl} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}><span className="mut" style={{ fontWeight: 500 }}>{a.lvl === 'crit' ? 'Urgente · ' : a.lvl === 'warn' ? 'Atenção · ' : 'Dica · '}</span>{a.t}</div>
                    <div className="tx2" style={{ fontSize: 13, marginTop: 2, lineHeight: 1.45 }}>{a.d}</div>
                  </div>
                  {a.act ? <button className="btn o s" style={{ flexShrink: 0 }} onClick={a.act}>{a.btn}</button> : null}
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '14px 0' }}><AlertIcon lvl="ok" /><span className="tx2">Tudo em ordem. Nenhum alerta agora.</span></div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 18 }}>
        <StatusBar
          segs={[
            { k: 'em dia', l: 'Em dia', c: ST.good, n: cnt('em dia') },
            { k: 'atraso', l: 'Em atraso', c: ST.warn, n: cnt('atraso') },
            { k: 'parou', l: 'Pararam', c: ST.gray, n: cnt('parou') },
            { k: 'reembolso', l: 'Pediram reembolso', c: ST.crit, n: cnt('reembolso') },
            { k: 'quitado', l: 'Quitados', c: '#7DB8FF', n: cnt('quitado') + cnt('entregue') },
          ]}
          onPick={(k) => go('clientes', k as Sit)}
        />
        <ModelBars rows={active} />
      </div>
    </div>
  )
}

function Kpi({ l, v, sub, subColor }: { l: string; v: string; sub?: string; subColor?: string }) {
  return (
    <div className="card">
      <div className="mut" style={{ fontSize: 13 }}>{l}</div>
      <div className="kv">{v}</div>
      {sub ? <div style={{ fontSize: 12, marginTop: 4, color: subColor || 'var(--mut)' }}>{sub}</div> : null}
    </div>
  )
}

function AlertIcon({ lvl }: { lvl: 'crit' | 'warn' | 'info' | 'ok' }) {
  const c = lvl === 'crit' ? ST.crit : lvl === 'warn' ? ST.warn : lvl === 'ok' ? ST.good : '#7DB8FF'
  const d = lvl === 'ok' ? 'M20 6 9 17l-5-5' : lvl === 'info' ? 'M12 16v-4M12 8h.01' : 'M12 8v5M12 16.5h.01'
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>
      {lvl === 'crit' ? <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /> : lvl === 'ok' ? null : <circle cx="12" cy="12" r="10" />}
      <path d={d} />
    </svg>
  )
}

function MonthChart({ data }: { data: { k: string; l: string; v: number; n: number }[] }) {
  const [hov, setHov] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const max = Math.max(...data.map((d) => d.v), 1)
  const step = max <= 1000 ? 250 : max <= 5000 ? 1000 : max <= 20000 ? 5000 : 10000
  const top = Math.ceil(max / step) * step || step
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const H = 250
  return (
    <div className="card" style={{ position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
        <div><h2 style={{ fontSize: 18, margin: 0 }}>Recebido por mês</h2><div className="mut" style={{ fontSize: 13 }}>Pagamentos confirmados, últimos 6 meses</div></div>
        <button className="btn o s" onClick={() => setTable(!table)}>{table ? 'Ver gráfico' : 'Ver tabela'}</button>
      </div>
      {table ? (
        <table className="t"><thead><tr><th>Mês</th><th>Recebido</th><th>Pagamentos</th></tr></thead><tbody>{data.map((d) => <tr key={d.k}><td>{d.l}/{d.k.slice(2, 4)}</td><td>{brl(d.v)}</td><td>{d.n}</td></tr>)}</tbody></table>
      ) : (
        <div style={{ display: 'flex', gap: 10 }}>
          <div style={{ position: 'relative', width: 56, height: H, flexShrink: 0 }}>
            {ticks.map((t) => <div key={t} className="mut" style={{ position: 'absolute', right: 6, bottom: (t / top) * H - 7, fontSize: 11 }}>{brl0(t).replace('R$ ', '')}</div>)}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ position: 'relative', height: H }} onMouseLeave={() => setHov(null)}>
              {ticks.map((t) => <div key={t} style={{ position: 'absolute', left: 0, right: 0, bottom: (t / top) * H, borderTop: t === 0 ? '1px solid #3A403B' : '1px solid #1C201D' }} />)}
              <div style={{ position: 'absolute', inset: 0, display: 'flex', gap: 2 }}>
                {data.map((d, i) => (
                  <div key={d.k} onMouseEnter={() => setHov(i)} style={{ flex: 1, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', cursor: 'default', background: hov === i ? 'rgba(255,255,255,.03)' : undefined, borderRadius: 6 }}>
                    <div style={{ width: '46%', maxWidth: 44, height: Math.max(d.v > 0 ? 3 : 0, (d.v / top) * H), background: '#3BFF8A', borderRadius: '4px 4px 0 0', opacity: hov === null || hov === i ? 1 : 0.55 }} />
                  </div>
                ))}
              </div>
              {hov !== null ? (
                <div role="status" style={{ position: 'absolute', left: `${((hov + 0.5) / data.length) * 100}%`, bottom: (data[hov].v / top) * H + 10, transform: 'translateX(-50%)', background: '#1A1D1A', border: '1px solid var(--line2)', borderRadius: 10, padding: '8px 12px', fontSize: 13, whiteSpace: 'nowrap', pointerEvents: 'none' }}>
                  <div className="mut" style={{ fontSize: 12 }}>{data[hov].l}/{data[hov].k.slice(2, 4)}</div>
                  <b>{brl(data[hov].v)}</b><span className="mut"> · {data[hov].n} pag.</span>
                </div>
              ) : null}
            </div>
            <div style={{ display: 'flex', gap: 2, marginTop: 6 }}>{data.map((d) => <div key={d.k} className="mut" style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>{d.l}</div>)}</div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatusBar({ segs, onPick }: { segs: { k: string; l: string; c: string; n: number }[]; onPick: (k: string) => void }) {
  const total = segs.reduce((a, s) => a + s.n, 0)
  const [hov, setHov] = useState<string | null>(null)
  return (
    <div className="card">
      <h2 style={{ fontSize: 18, margin: 0 }}>Situação dos planos</h2>
      <div className="mut" style={{ fontSize: 13, marginBottom: 14 }}>{total} plano(s) no total · clique para ver a lista</div>
      <div style={{ display: 'flex', gap: 2, height: 22, borderRadius: 6, overflow: 'hidden', background: '#1C201D' }}>
        {total ? segs.filter((s) => s.n).map((s) => (
          <button key={s.k} title={`${s.l}: ${s.n}`} aria-label={`${s.l}: ${s.n}`} onClick={() => onPick(s.k)} onMouseEnter={() => setHov(s.k)} onMouseLeave={() => setHov(null)}
            style={{ flex: s.n, background: s.c, border: 0, padding: 0, opacity: hov === null || hov === s.k ? 1 : 0.5 }} />
        )) : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 14 }}>
        {segs.map((s) => (
          <button key={s.k} onClick={() => onPick(s.k)} onMouseEnter={() => setHov(s.k)} onMouseLeave={() => setHov(null)} style={{ display: 'flex', alignItems: 'center', gap: 10, background: hov === s.k ? '#161916' : 'transparent', border: 0, color: 'var(--tx)', padding: '6px 8px', borderRadius: 8, textAlign: 'left' }}>
            <span style={{ width: 12, height: 12, borderRadius: 3, background: s.c, flexShrink: 0 }} />
            <span style={{ flex: 1, fontSize: 14 }}>{s.l}</span>
            <b style={{ fontSize: 14 }}>{s.n}</b>
            <span className="mut" style={{ fontSize: 13, width: 44, textAlign: 'right' }}>{total ? Math.round((s.n / total) * 100) : 0}%</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function ModelBars({ rows }: { rows: Row[] }) {
  const map = new Map<string, { n: number; paid: number }>()
  rows.forEach((r) => { const m = map.get(r.p.model) || { n: 0, paid: 0 }; m.n++; m.paid += r.st.paid; map.set(r.p.model, m) })
  const list = [...map.entries()].sort((a, b) => b[1].n - a[1].n)
  const max = Math.max(...list.map((x) => x[1].n), 1)
  return (
    <div className="card">
      <h2 style={{ fontSize: 18, margin: 0 }}>Planos ativos por aparelho</h2>
      <div className="mut" style={{ fontSize: 13, marginBottom: 14 }}>Quais iPhones estão saindo mais</div>
      {list.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.map(([name, v]) => (
            <div key={name} title={`${name}: ${v.n} plano(s), ${brl(v.paid)} já pago`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 5 }}><span>{name}</span><span><b>{v.n}</b> <span className="mut">· {brl0(v.paid)} pago</span></span></div>
              <div style={{ height: 8, background: '#1C201D', borderRadius: 4 }}><div style={{ height: 8, width: `${(v.n / max) * 100}%`, background: '#3BFF8A', borderRadius: 4 }} /></div>
            </div>
          ))}
        </div>
      ) : <p className="mut" style={{ margin: 0 }}>Nenhum plano ativo ainda. Assim que os clientes escolherem o iPhone, aparece aqui.</p>}
    </div>
  )
}
