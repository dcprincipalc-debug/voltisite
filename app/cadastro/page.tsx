'use client'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { sb } from '@/lib/supabase'
import { AuthShell } from '@/components/AuthShell'

const onlyDigits = (v: string) => v.replace(/\D/g, '')
function cpfOk(c: string) {
  c = onlyDigits(c)
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false
  for (const t of [9, 10]) {
    let s = 0
    for (let i = 0; i < t; i++) s += Number(c[i]) * (t + 1 - i)
    if (((s * 10) % 11) % 10 !== Number(c[t])) return false
  }
  return true
}
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')

function Form() {
  const router = useRouter()
  const q = useSearchParams()
  const [v, setV] = useState({ name: '', email: '', cpf: '', birth: '', phone: '', cep: '', uf: '', city: '', street: '', number: '', district: '', pw: '' })
  const [ok, setOk] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value })

  async function lookupCep() {
    const c = onlyDigits(v.cep)
    if (c.length !== 8) return
    try {
      const r = await fetch(`https://viacep.com.br/ws/${c}/json/`).then((x) => x.json())
      if (!r.erro) setV((o) => ({ ...o, uf: r.uf || o.uf, city: r.localidade || o.city, street: r.logradouro || o.street, district: r.bairro || o.district }))
    } catch { /* preenchimento manual */ }
  }

  async function go(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    if (v.name.trim().split(/\s+/).length < 2) return setErr('Digite seu nome completo.')
    if (!cpfOk(v.cpf)) return setErr('CPF inválido.')
    if (onlyDigits(v.phone).length < 10) return setErr('Digite o celular com DDD.')
    if (onlyDigits(v.cep).length !== 8 || !v.uf || !v.city || !v.street || !v.number || !v.district) return setErr('Preencha o endereço completo. Ele é usado para emitir boleto e para a entrega.')
    if (v.pw.length < 8) return setErr('A senha precisa ter pelo menos 8 caracteres.')
    if (!ok) return setErr('Aceite os termos para continuar.')
    setBusy(true)
    const { data, error } = await sb().auth.signUp({
      email: v.email.trim().toLowerCase(), password: v.pw,
      options: {
        emailRedirectTo: window.location.origin + '/app',
        data: { name: v.name.trim(), cpf: onlyDigits(v.cpf), birth: v.birth, phone: onlyDigits(v.phone), cep: onlyDigits(v.cep), uf: v.uf, city: v.city.trim(), street: v.street.trim(), number: v.number.trim(), district: v.district.trim() },
      },
    })
    setBusy(false)
    if (error) return setErr(error.message.includes('registered') ? 'Esse e-mail já tem conta. Use "Entrar".' : 'Não foi possível criar a conta. Tente de novo.')
    const pick = q.get('m') ? `?m=${q.get('m')}&f=${q.get('f') || 's'}&n=${q.get('n') || ''}` : ''
    if (data.session) { router.replace('/app' + pick); router.refresh() } else setSent(true)
  }

  if (sent) return (
    <AuthShell title="Confira seu e-mail" sub={`Enviamos um link de confirmação para ${v.email}.`}>
      <p className="tx2">Clique no link para ativar a conta. Depois é só entrar e escolher seu plano.</p>
      <Link className="btn" href="/entrar" style={{ display: 'block', textAlign: 'center', marginTop: 16 }}>Ir para Entrar</Link>
    </AuthShell>
  )

  return (
    <AuthShell title="Criar conta grátis" sub="Conta ativa na hora. Nenhum pagamento é cobrado agora.">
      <form onSubmit={go} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div><label className="l" htmlFor="nm">Nome completo</label><input id="nm" className="f" autoComplete="name" required value={v.name} onChange={set('name')} /></div>
        <div className="grid2">
          <div><label className="l" htmlFor="cpf">CPF</label><input id="cpf" className="f" inputMode="numeric" required value={v.cpf} onChange={set('cpf')} placeholder="000.000.000-00" /></div>
          <div><label className="l" htmlFor="bd">Data de nascimento</label><input id="bd" className="f" type="date" required value={v.birth} onChange={set('birth')} /></div>
        </div>
        <div className="grid2">
          <div><label className="l" htmlFor="em">E-mail</label><input id="em" className="f" type="email" autoComplete="email" required value={v.email} onChange={set('email')} /></div>
          <div><label className="l" htmlFor="ph">Celular com DDD</label><input id="ph" className="f" type="tel" autoComplete="tel" required value={v.phone} onChange={set('phone')} placeholder="(11) 90000-0000" /></div>
        </div>
        <div className="grid2">
          <div><label className="l" htmlFor="cep">CEP</label><input id="cep" className="f" inputMode="numeric" autoComplete="postal-code" required value={v.cep} onChange={set('cep')} onBlur={lookupCep} placeholder="00000-000" /></div>
          <div><label className="l" htmlFor="uf">Estado</label><select id="uf" className="f" required value={v.uf} onChange={set('uf')}><option value="">Selecione</option>{UFS.map((u) => <option key={u}>{u}</option>)}</select></div>
        </div>
        <div><label className="l" htmlFor="ct">Cidade</label><input id="ct" className="f" required value={v.city} onChange={set('city')} /></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,3fr) minmax(0,1fr)', gap: 16 }}>
          <div><label className="l" htmlFor="st">Rua</label><input id="st" className="f" required value={v.street} onChange={set('street')} /></div>
          <div><label className="l" htmlFor="nu">Número</label><input id="nu" className="f" required value={v.number} onChange={set('number')} /></div>
        </div>
        <div><label className="l" htmlFor="ds">Bairro</label><input id="ds" className="f" required value={v.district} onChange={set('district')} /></div>
        <div><label className="l" htmlFor="pw">Senha (mínimo 8 caracteres)</label><input id="pw" className="f" type="password" autoComplete="new-password" required value={v.pw} onChange={set('pw')} /></div>
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14 }} className="tx2">
          <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} style={{ marginTop: 3, width: 18, height: 18, accentColor: '#3BFF8A' }} />
          <span>Li e aceito os termos de uso e a política de privacidade. Entendo que a VOLTI é uma compra programada: recebo o iPhone ao quitar 100%, posso desistir em 7 dias com devolução total e, depois disso, há taxa de cancelamento.</span>
        </label>
        {err ? <div className="err" role="alert">{err}</div> : null}
        <button className="btn" disabled={busy} style={{ padding: 16, fontSize: 16 }}>{busy ? 'Criando…' : 'Criar minha conta'}</button>
        <div style={{ textAlign: 'center', fontSize: 14 }} className="tx2">Já tem conta? <Link href="/entrar" style={{ color: 'var(--g)' }}>Entrar</Link></div>
      </form>
    </AuthShell>
  )
}

export default function Cadastro() {
  return <Suspense><Form /></Suspense>
}
