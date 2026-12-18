import { NextResponse } from 'next/server'
import { sbAdmin } from '@/lib/supabase-server'
import { getOrderStatus } from '@/lib/pagarme'

// Configure na Pagar.me: Configurações > Webhooks > URL https://SEU-SITE/api/webhooks/pagarme?token=PAGARME_WEBHOOK_TOKEN
// Eventos: order.paid, order.payment_failed, order.canceled, charge.paid
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get('token')
  if (!process.env.PAGARME_WEBHOOK_TOKEN || token !== process.env.PAGARME_WEBHOOK_TOKEN) return NextResponse.json({ ok: false }, { status: 401 })
  const ev = await req.json().catch(() => null)
  const orderId: string | undefined = ev?.data?.order?.id || (String(ev?.data?.id || '').startsWith('or_') ? ev.data.id : undefined)
  if (!orderId) return NextResponse.json({ ok: true, ignored: true })
  // Não confia no corpo do aviso: confirma direto na Pagar.me
  const o = await getOrderStatus(orderId)
  const db = sbAdmin()
  const { data: pay } = await db.from('payments').select('*').eq('gateway_order_id', orderId).single()
  if (!pay) return NextResponse.json({ ok: true, unknown: true })
  if (o.status === 'paid' && pay.status !== 'confirmado') {
    await db.from('payments').update({ status: 'confirmado', confirmed_at: new Date().toISOString(), amount: o.paidAmount || pay.amount }).eq('id', pay.id)
  } else if ((o.status === 'canceled' || o.status === 'failed') && pay.status === 'pendente') {
    await db.from('payments').update({ status: 'expirado' }).eq('id', pay.id)
  }
  return NextResponse.json({ ok: true })
}
