import { Logo } from '@/components/ui'

export function AuthShell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="wrap" style={{ paddingTop: 22, paddingBottom: 22, width: '100%' }}><Logo /></header>
      <main style={{ flex: 1, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '24px 20px 60px' }}>
        <div className="card" style={{ width: '100%', maxWidth: 560, padding: 36 }}>
          <h1 style={{ fontSize: 32, margin: '0 0 6px' }}>{title}</h1>
          <p className="tx2" style={{ margin: '0 0 24px' }}>{sub}</p>
          {children}
        </div>
      </main>
    </div>
  )
}
