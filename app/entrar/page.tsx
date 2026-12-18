'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { sb } from '@/lib/supabase'
import { AuthShell } from '@/components/AuthShell'

export default function Entrar() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function go(e: React.FormEvent) {
    e.preventDefault()
    setErr(''); setBusy(true)
    const { data, error } = await sb().auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw })
    if (error || !data.user) { setBusy(false); setErr(error?.message?.includes('confirm') ? 'Confirme seu e-mail pelo link que enviamos antes de entrar.' : 'E-mail ou senha incorretos.'); return }
    const { data: prof } = await sb().from('profiles').select('role').eq('id', data.user.id).single()
    router.replace(prof?.role === 'ghost' ? '/ghost' : '/app')
    router.refresh()
  }
  async function forgot() {
    if (!email) { setErr('Digite seu e-mail acima e clique de novo em "Esqueci a senha".'); return }
    await sb().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: window.location.origin + '/nova-senha' })
    setErr('Se esse e-mail tiver conta, enviamos um link para criar uma nova senha.')
  }
  return (
    <AuthShell title="Entrar" sub="Acesse sua conta para acompanhar seu plano.">
      <form onSubmit={go} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div><label className="l" htmlFor="em">E-mail</label><input id="em" className="f" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="l" htmlFor="pw">Senha</label><input id="pw" className="f" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {err ? <div className="err" role="alert">{err}</div> : null}
        <button className="btn" disabled={busy} style={{ padding: 16, fontSize: 16 }}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
          <button type="button" onClick={forgot} style={{ background: 'none', border: 0, color: 'var(--tx2)', padding: 0 }}>Esqueci a senha</button>
          <Link href="/cadastro" style={{ color: 'var(--g)' }}>Criar conta grátis</Link>
        </div>
      </form>
    </AuthShell>
  )
}
