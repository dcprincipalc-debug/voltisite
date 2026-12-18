import { NextResponse } from 'next/server'
import { randomInt } from 'crypto'
import { currentUser, sbAdmin } from '@/lib/supabase-server'
import { monthKey, planStats, type Payment, type Plan } from '@/lib/plan'

// Sorteio do mês (só Ghost). Participa quem pagou 50%+ e está em dia.
export async function POST(req: Request) {
  const me = await currentUser()
  if (!me || me.profile.role !== 'ghost') return NextResponse.json({ error: 'Sem permissão.' }, { status: 403 })
  const { action, plan_id } = await req.json().catch(() => ({}))
  const db = sbAdmin()
  const { data: s } = await db.from('settings').select('spa_auth').eq('id', 1).single()
  if (!s?.spa_auth) return NextResponse.json({ error: 'Cadastre o nº da autorização SPA/MF em Configurações.' }, { status: 400 })
  const mk = monthKey()
  const { data: done } = await db.from('draws').select('month').eq('month', mk).maybeSingle()
  if (done) return NextResponse.json({ error: 'O sorteio deste mês já foi feito.' }, { status: 400 })
  const { data: plans } = await db.from('plans').select('*').eq('status', 'ativo')
  const { data: pays } = await db.from('payments').select('*')
  const elig = (plans || []).map((p) => ({ p: p as Plan, st: planStats(p as Plan, (pays || []) as Payment[]) })).filter((x) => x.st.eligible)
  if (action === 'pick') {
    if (!elig.length) return NextResponse.json({ error: 'Ninguém participando.' }, { status: 400 })
    const w = elig[randomInt(elig.length)]
    return NextResponse.json({ plan_id: w.p.id })
  }
  if (action === 'confirm') {
    const w = elig.find((x) => x.p.id === plan_id)
    if (!w) return NextResponse.json({ error: 'Cliente não está mais participando.' }, { status: 400 })
    const { data: prof } = await db.from('profiles').select('name').eq('id', w.p.user_id).single()
    const { error } = await db.from('draws').insert({ month: mk, plan_id: w.p.id, user_id: w.p.user_id, user_name: prof?.name || '', model: w.p.model, prize: w.st.remaining, participants: elig.length })
    if (error) return NextResponse.json({ error: 'Não foi possível registrar.' }, { status: 500 })
    await db.from('payments').insert({ plan_id: w.p.id, user_id: w.p.user_id, amount: w.st.remaining, method: 'sorteio', status: 'confirmado', confirmed_at: new Date().toISOString() })
    return NextResponse.json({ ok: true })
  }
  return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
}
