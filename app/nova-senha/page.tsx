'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { sb } from '@/lib/supabase'
import { AuthShell } from '@/components/AuthShell'

export default function NovaSenha() {
  const router = useRouter()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  async function go(e: React.FormEvent) {
    e.preventDefault()
    if (pw.length < 8) { setErr('A senha precisa ter pelo menos 8 caracteres.'); return }
    const { error } = await sb().auth.updateUser({ password: pw })
    if (error) { setErr('O link expirou. Peça um novo em "Esqueci a senha".'); return }
    router.replace('/app')
  }
  return (
    <AuthShell title="Nova senha" sub="Escolha uma senha nova para sua conta.">
      <form onSubmit={go} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div><label className="l" htmlFor="pw">Nova senha</label><input id="pw" className="f" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
        {err ? <div className="err" role="alert">{err}</div> : null}
        <button className="btn">Salvar senha</button>
      </form>
    </AuthShell>
  )
}
