import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export async function sbServer() {
  const store = await cookies()
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => store.set(name, value, options)) } catch { /* chamado de um Server Component */ } },
    },
  })
}

// Cliente com poderes de administrador: só no servidor, nunca no navegador.
export function sbAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
}

// Usuário logado + perfil (ou null)
export async function currentUser() {
  const s = await sbServer()
  const { data } = await s.auth.getUser()
  if (!data.user) return null
  const { data: profile } = await sbAdmin().from('profiles').select('*').eq('id', data.user.id).single()
  return profile ? { id: data.user.id, profile } : null
}
