import { NextResponse } from 'next/server'
import { currentUser, sbAdmin } from '@/lib/supabase-server'
import { DAY, planStats, type Payment, type Plan } from '@/lib/plan'

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  const { plan_id, pix_key } = await req.json().catch(() => ({}))
  if (!pix_key || String(pix_key).trim().length < 5) return NextResponse.json({ error: 'Informe sua chave Pix.' }, { status: 400 })
  const db = sbAdmin()
  const { data: plan } = await db.from('plans').select('*').eq('id', plan_id).eq('user_id', me.id).single()
  if (!plan || plan.status !== 'ativo') return NextResponse.json({ error: 'Plano não pode ser cancelado.' }, { status: 400 })
  const { data: pays } = await db.from('payments').select('*').eq('plan_id', plan.id)
  const st = planStats(plan as Plan, (pays || []) as Payment[])
  if (st.sit === 'quitado') return NextResponse.json({ error: 'Plano já quitado. Fale com o suporte.' }, { status: 400 })
  const { data: s } = await db.from('settings').select('cancel_fee_pct').eq('id', 1).single()
  // Pagamentos de prêmio (sorteio) não entram no reembolso
  const paidCash = (pays || []).filter((p) => p.status === 'confirmado' && p.method !== 'sorteio').reduce((a, p) => a + Number(p.amount), 0)
  const within7 = Date.now() - new Date(plan.created_at).getTime() <= 7 * DAY
  const fee = within7 ? 0 : Math.round(paidCash * Number(s?.cancel_fee_pct ?? 10)) / 100
  const { error } = await db.from('refunds').insert({ plan_id: plan.id, user_id: me.id, paid: paidCash, fee, amount: Math.round((paidCash - fee) * 100) / 100, within7, pix_key: String(pix_key).trim().slice(0, 120) })
  if (error) return NextResponse.json({ error: 'Não foi possível enviar.' }, { status: 500 })
  await db.from('plans').update({ status: 'cancelamento' }).eq('id', plan.id)
  return NextResponse.json({ ok: true })
}
