'use client'
import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { sb } from '@/lib/supabase'
import { DEFAULT_SETTINGS, type Settings } from '@/lib/plan'

export const Bolt = ({ size = 17 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#0A0B0A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" /></svg>
)
export const Logo = () => (
  <Link href="/" className="logo" style={{ color: 'inherit' }}><i><Bolt /></i><b>VOLTI</b></Link>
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
