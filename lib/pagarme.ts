import 'server-only'
// Integração Pagar.me (Stone) · API v5. Docs: https://docs.pagar.me/reference/criar-pedido-2
const API = 'https://api.pagar.me/core/v5'

export const pagarmeEnabled = () => !!process.env.PAGARME_SECRET_KEY

function auth() {
  return 'Basic ' + Buffer.from(process.env.PAGARME_SECRET_KEY + ':').toString('base64')
}

type Profile = { name: string; email: string; cpf: string; phone: string; cep: string; uf: string; city: string; street: string; number: string; district: string }

function customer(p: Profile) {
  const phone = (p.phone || '').replace(/\D/g, '')
  return {
    name: p.name,
    email: p.email,
    document: (p.cpf || '').replace(/\D/g, ''),
    type: 'individual',
    phones: { mobile_phone: { country_code: '55', area_code: phone.slice(0, 2) || '11', number: phone.slice(2) || '000000000' } },
    address: {
      line_1: [p.number, p.street, p.district].filter(Boolean).join(', ') || 'Não informado',
      zip_code: (p.cep || '').replace(/\D/g, ''),
      city: p.city || 'Não informado',
      state: (p.uf || 'SP').toUpperCase(),
      country: 'BR',
    },
  }
}

async function call(path: string, init?: RequestInit) {
  const r = await fetch(API + path, { ...init, headers: { Authorization: auth(), 'Content-Type': 'application/json', ...(init?.headers || {}) }, cache: 'no-store' })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error('Pagar.me ' + r.status + ': ' + JSON.stringify(body).slice(0, 500))
  return body
}

export type Method = 'pix' | 'boleto' | 'cartao'

export async function createOrder(opts: { method: Method; amount: number; description: string; code: string; profile: Profile; successUrl: string }) {
  const cents = Math.round(opts.amount * 100)
  const payment =
    opts.method === 'pix'
      ? { payment_method: 'pix', pix: { expires_in: 24 * 3600, additional_information: [{ name: 'Plano', value: opts.description.slice(0, 60) }] } }
      : opts.method === 'boleto'
        ? { payment_method: 'boleto', boleto: { instructions: 'Pagamento do plano VOLTI. Não receber após o vencimento.', due_at: new Date(Date.now() + 3 * 86400000).toISOString(), type: 'DM' } }
        : { payment_method: 'checkout', checkout: { expires_in: 120, accepted_payment_methods: ['credit_card'], success_url: opts.successUrl, customer_editable: false, skip_checkout_success_page: false, credit_card: { capture: true, statement_descriptor: 'VOLTI', installments: [{ number: 1, total: cents }] } } }
  const order = await call('/orders', {
    method: 'POST',
    body: JSON.stringify({ code: opts.code, items: [{ amount: cents, description: opts.description.slice(0, 250), quantity: 1, code: 'plano' }], customer: customer(opts.profile), payments: [payment] }),
  })
  const tx = order.charges?.[0]?.last_transaction || {}
  return {
    orderId: order.id as string,
    pixQrCode: tx.qr_code as string | undefined,
    pixQrUrl: tx.qr_code_url as string | undefined,
    expiresAt: tx.expires_at as string | undefined,
    boletoUrl: (tx.pdf || tx.url) as string | undefined,
    boletoLine: tx.line as string | undefined,
    checkoutUrl: order.checkouts?.[0]?.payment_url as string | undefined,
  }
}

// Consulta o pedido direto na Pagar.me (usado pelo webhook para não confiar só no aviso recebido)
export async function getOrderStatus(orderId: string) {
  const order = await call('/orders/' + encodeURIComponent(orderId))
  return { status: order.status as string, code: order.code as string | undefined, paidAmount: (order.charges || []).filter((c: { status: string }) => c.status === 'paid').reduce((a: number, c: { paid_amount?: number; amount: number }) => a + (c.paid_amount ?? c.amount), 0) / 100 }
}
