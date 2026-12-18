import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'VOLTI · Compra programada de iPhone',
  description: 'Escolha o modelo, trave o preço e pague por dia, por semana ou por mês. Sem juros.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  )
}
