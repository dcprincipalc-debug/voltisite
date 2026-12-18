import { NextResponse } from 'next/server'
import { currentUser, sbAdmin } from '@/lib/supabase-server'
import { DEFAULT_SETTINGS, PF, installmentOf, isFreq, type Model } from '@/lib/plan'

export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  const { model_id, freq, n } = await req.json().catch(() => ({}))
  if (!isFreq(freq) || !PF[freq].terms.includes(Number(n))) return NextResponse.json({ error: 'Plano inválido.' }, { status: 400 })
  const db = sbAdmin()
  const { data: active } = await db.from('plans').select('id').eq('user_id', me.id).in('status', ['ativo', 'cancelamento']).limit(1)
  if (active?.length) return NextResponse.json({ error: 'Você já tem um plano ativo.' }, { status: 400 })
  const { data: s } = await db.from('settings').select('models').eq('id', 1).single()
  const models: Model[] = (s?.models as Model[]) || DEFAULT_SETTINGS.models
  const m = models.find((x) => x.id === model_id)
  if (!m) return NextResponse.json({ error: 'Modelo inválido.' }, { status: 400 })
  const { data, error } = await db.from('plans').insert({ user_id: me.id, model_id: m.id, model: m.name, price: m.price, freq, n: Number(n), installment: installmentOf(m.price, Number(n)) }).select().single()
  if (error) return NextResponse.json({ error: 'Não foi possível criar o plano.' }, { status: 500 })
  return NextResponse.json({ plan: data })
}
