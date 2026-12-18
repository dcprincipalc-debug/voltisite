// Regras de plano compartilhadas (navegador e servidor)
export type Freq = 'd' | 's' | 'm'
export const DAY = 86400000
export const PF: Record<Freq, { l: string; adj: string; days: number; terms: number[]; tl: string[]; unit: string }> = {
  d: { l: 'Diário', adj: 'por dia', days: 1, terms: [180, 365, 540], tl: ['6 meses', '1 ano', '1 ano e meio'], unit: 'dias' },
  s: { l: 'Semanal', adj: 'por semana', days: 7, terms: [26, 52, 78], tl: ['6 meses', '1 ano', '1 ano e meio'], unit: 'semanas' },
  m: { l: 'Mensal', adj: 'por mês', days: 30, terms: [6, 12, 18], tl: ['6 meses', '1 ano', '1 ano e meio'], unit: 'meses' },
}
export const isFreq = (f: unknown): f is Freq => f === 'd' || f === 's' || f === 'm'

export type Model = { id: string; name: string; price: number; photo?: string }
export type Settings = { pix_key: string; pix_name: string; cancel_fee_pct: number; delivery_days: number; spa_auth: string; models: Model[] }
export const DEFAULT_SETTINGS: Settings = {
  pix_key: '', pix_name: 'VOLTI', cancel_fee_pct: 10, delivery_days: 5, spa_auth: '',
  models: [
    { id: 'ip15', name: 'iPhone 15 · 128 GB', price: 4599, photo: '/img/iphone-azul.webp' },
    { id: 'ip16', name: 'iPhone 16 · 128 GB', price: 5499, photo: '/img/iphone-azul.webp' },
    { id: 'ip16p', name: 'iPhone 16 Pro · 256 GB', price: 7999, photo: '/img/iphone-titanio.webp' },
    { id: 'ip17pm', name: 'iPhone 17 Pro Max · 256 GB', price: 11499, photo: '/img/iphone-preto.webp' },
  ],
}

export const installmentOf = (price: number, n: number) => Math.ceil((price / n) * 100) / 100

export function planCalc(price: number, f: Freq, n: number, extra = 0) {
  const pf = PF[f]
  const inst = installmentOf(price, n)
  const per = inst + extra
  const periods = Math.ceil(price / per - 1e-9)
  const days = periods * pf.days
  return { pf, inst, per, periods, days, date: new Date(Date.now() + days * DAY), half: new Date(Date.now() + (days / 2) * DAY), monthly: (per * 30) / pf.days }
}

export type Plan = { id: string; user_id: string; model_id: string; model: string; price: number; freq: Freq; n: number; installment: number; status: string; created_at: string; delivered_at?: string | null }
export type Payment = { id: string; plan_id: string; user_id: string; amount: number; method: string; status: string; created_at: string; confirmed_at?: string | null; pix_qr_code?: string | null; pix_qr_url?: string | null; boleto_url?: string | null; boleto_line?: string | null; checkout_url?: string | null; expires_at?: string | null }
export type Sit = 'em dia' | 'atraso' | 'parou' | 'reembolso' | 'cancelado' | 'quitado' | 'entregue'

export function planStats(p: Plan, payments: Payment[]) {
  const pays = payments.filter((x) => x.plan_id === p.id)
  const conf = pays.filter((x) => x.status === 'confirmado')
  const paid = conf.reduce((a, x) => a + Number(x.amount), 0)
  const pending = pays.filter((x) => x.status === 'pendente').reduce((a, x) => a + Number(x.amount), 0)
  const inst = Number(p.installment) || 1
  const price = Number(p.price)
  const count = Math.min(p.n, Math.floor(paid / inst + 0.001))
  const pct = Math.min(100, Math.round((paid / price) * 100))
  const pd = (PF[p.freq] || PF.m).days
  const start = new Date(p.created_at).getTime()
  const nextDue = start + (count + 1) * pd * DAY
  const lastPay = conf.reduce((a, x) => Math.max(a, new Date(x.confirmed_at || x.created_at).getTime()), 0)
  const late = Math.floor((Date.now() - nextDue) / DAY) - (pd === 1 ? 2 : 0)
  let sit: Sit = 'em dia'
  if (p.status === 'cancelado') sit = 'cancelado'
  else if (p.status === 'cancelamento') sit = 'reembolso'
  else if (p.status === 'entregue') sit = 'entregue'
  else if (paid >= price - 0.01) sit = 'quitado'
  else if (late > 60) sit = 'parou'
  else if (late > 0) sit = 'atraso'
  const eligible = sit === 'em dia' && pct >= 50
  return { paid, pending, count, pct, nextDue, lastPay, late, sit, eligible, remaining: Math.max(0, Math.round((price - paid) * 100) / 100), pays }
}

export const SIT: Record<Sit, [string, string]> = {
  'em dia': ['p-ok', 'Em dia'], atraso: ['p-warn', 'Em atraso'], parou: ['p-gray', 'Parou'], reembolso: ['p-bad', 'Pediu reembolso'],
  cancelado: ['p-gray', 'Cancelado'], quitado: ['p-blue', 'Quitado · entregar'], entregue: ['p-ok', 'Entregue'],
}

export const brl = (v: number) => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const brl0 = (v: number) => 'R$ ' + Math.round(Number(v) || 0).toLocaleString('pt-BR')
export const dt = (v?: string | number | null) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—')
export function fmtDur(days: number) {
  days = Math.ceil(days)
  if (days <= 0) return 'agora'
  const y = Math.floor(days / 365), m = Math.floor((days % 365) / 30), d = days - y * 365 - m * 30
  const p: string[] = []
  if (y) p.push(y + (y > 1 ? ' anos' : ' ano'))
  if (m) p.push(m + (m > 1 ? ' meses' : ' mês'))
  if (!y && d && p.length < 2) p.push(d + (d > 1 ? ' dias' : ' dia'))
  if (!p.length) p.push(d + ' dias')
  return p.join(' e ')
}
export const monthKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
