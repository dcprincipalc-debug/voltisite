'use client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { sb } from '@/lib/supabase'
import { DEFAULT_SETTINGS, type Settings } from '@/lib/plan'

export const Bolt = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#0A0B0A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
)
// Logo VOLTI: o "O" é um anel de progresso enchendo
export const Ring = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 54 54" aria-hidden="true" style={{ display: 'block' }}>
    <circle cx="27" cy="27" r="21" fill="none" stroke="#25302A" strokeWidth="9" />
    <circle cx="27" cy="27" r="21" fill="none" stroke="#3BFF8A" strokeWidth="9" strokeLinecap="round" strokeDasharray="100 132" transform="rotate(-90 27 27)" />
  </svg>
)
export const Logo = ({ size = 32 }: { size?: number }) => (
  <Link href="/" className="logo" aria-label="VOLTI, página inicial" style={{ color: 'inherit', fontSize: size }}>
    <span>V</span><Ring size={Math.round(size * 0.86)} /><span>LTI</span>
  </Link>
)
export const Check = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3BFF8A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}><path d="M20 6 9 17l-5-5" /></svg>
)

export function useSettings() {
  const [s, setS] = useState<Settings>(DEFAULT_SETTINGS)
  const reload = useCallback(async () => {
    const { data } = await sb().from('settings').select('*').eq('id', 1).maybeSingle()
    if (data) setS({ ...DEFAULT_SETTINGS, ...data, models: data.models?.length ? data.models : DEFAULT_SETTINGS.models })
  }, [])
  useEffect(() => { reload() }, [reload])
  return { settings: s, reload }
}

export function useToast() {
  const [msg, setMsg] = useState('')
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 2800); return () => clearTimeout(t) }, [msg])
  return { toast: setMsg, node: msg ? <div className="toast" role="status">{msg}</div> : null }
}

export function Pill({ kind, children }: { kind: string; children: React.ReactNode }) {
  return <span className={'pill ' + kind}>{children}</span>
}
