import { NextResponse } from 'next/server'
import { currentUser, sbAdmin } from '@/lib/supabase-server'
import { createOrder, pagarmeEnabled, type Method } from '@/lib/pagarme'
import { planStats, type Payment, type Plan } from '@/lib/plan'

// Cria uma cobrança (Pix, boleto ou cartão) para o plano do cliente.
// Sem chave da Pagar.me configurada, cai no modo manual: o cliente paga na chave Pix e o Ghost confirma.
export async function POST(req: Request) {
  const me = await currentUser()
  if (!me) return NextResponse.json({ error: 'Faça login.' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const amount = Math.round(Number(body.amount) * 100) / 100
  const method: Method = ['pix', 'boleto', 'cartao'].includes(body.method) ? body.method : 'pix'
  if (!(amount >= 5)) return NextResponse.json({ error: 'Valor mínimo: R$ 5,00.' }, { status: 400 })
  if (method === 'boleto' && amount < 20) return NextResponse.json({ error: 'Boleto a partir de R$ 20,00. Para valores menores, use Pix.' }, { status: 400 })
  const db = sbAdmin()
  const { data: plan } = await db.from('plans').select('*').eq('id', body.plan_id).eq('user_id', me.id).single()
  if (!plan || plan.status !== 'ativo') return NextResponse.json({ error: 'Plano não está ativo.' }, { status: 400 })
  const { data: pays } = await db.from('payments').select('*').eq('plan_id', plan.id)
  const st = planStats(plan as Plan, (pays || []) as Payment[])
  if (amount > st.remaining + 0.01) return NextResponse.json({ error: 'Valor maior que o saldo restante (' + st.remaining.toFixed(2) + ').' }, { status: 400 })

  if (!pagarmeEnabled()) {
    const { data, error } = await db.from('payments').insert({ plan_id: plan.id, user_id: me.id, amount, method: 'manual' }).select().single()
    if (error) return NextResponse.json({ error: 'Não foi possível registrar.' }, { status: 500 })
    return NextResponse.json({ payment: data, manual: true })
  }
  const { data: pay, error } = await db.from('payments').insert({ plan_id: plan.id, user_id: me.id, amount, method }).select().single()
  if (error || !pay) return NextResponse.json({ error: 'Não foi possível registrar.' }, { status: 500 })
  try {
    const site = process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin
    const o = await createOrder({ method, amount, description: 'VOLTI · ' + plan.model, code: pay.id, profile: me.profile, successUrl: site + '/app?pago=1' })
    const { data: upd } = await db.from('payments').update({ gateway_order_id: o.orderId, pix_qr_code: o.pixQrCode, pix_qr_url: o.pixQrUrl, boleto_url: o.boletoUrl, boleto_line: o.boletoLine, checkout_url: o.checkoutUrl, expires_at: o.expiresAt || null }).eq('id', pay.id).select().single()
    return NextResponse.json({ payment: upd })
  } catch (e) {
    console.error(e)
    await db.from('payments').delete().eq('id', pay.id)
    return NextResponse.json({ error: 'O pagamento não pôde ser gerado agora. Confira se CPF, telefone e endereço do seu cadastro estão completos e tente de novo.' }, { status: 502 })
  }
}
