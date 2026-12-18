'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { brl, dt, type Payment, type Settings } from '@/lib/plan'

// Mostra a cobrança gerada: QR Pix + copia e cola, boleto ou link do cartão.
export function PayView({ p, settings, onClose, toast }: { p: Payment; settings: Settings; onClose: () => void; toast: (m: string) => void }) {
  const [qr, setQr] = useState('')
  const code = p.pix_qr_code || ''
  useEffect(() => {
    if (code) QRCode.toDataURL(code, { margin: 1, width: 240 }).then(setQr).catch(() => setQr(''))
  }, [code])
  const copy = async (t: string, m: string) => { try { await navigator.clipboard.writeText(t); toast(m) } catch { toast('Copie manualmente') } }
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Pagamento">
      <div className="card" style={{ maxWidth: 460 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>{p.method === 'boleto' ? 'Boleto' : p.method === 'cartao' ? 'Cartão de crédito' : 'Pix'} de {brl(p.amount)}</h2>
          <button className="btn o s" onClick={onClose}>Fechar</button>
        </div>
        {p.status === 'confirmado' ? (
          <p style={{ color: 'var(--g)', fontWeight: 700, fontSize: 18, marginTop: 20 }}>Pagamento confirmado. Obrigado!</p>
        ) : p.method === 'manual' ? (
          <div style={{ marginTop: 18 }}>
            <p className="tx2" style={{ lineHeight: 1.55, margin: '0 0 14px' }}>Faça um Pix de <b style={{ color: 'var(--tx)' }}>{brl(p.amount)}</b> para a chave abaixo. Assim que a VOLTI conferir, o valor entra no seu plano.</p>
            <div className="card" style={{ padding: 14, background: 'var(--bg)' }}><div className="mut" style={{ fontSize: 12 }}>Chave Pix · {settings.pix_name}</div><b style={{ wordBreak: 'break-all' }}>{settings.pix_key || 'Chave ainda não cadastrada'}</b></div>
            {settings.pix_key ? <button className="btn" style={{ width: '100%', marginTop: 12 }} onClick={() => copy(settings.pix_key, 'Chave Pix copiada')}>Copiar chave Pix</button> : null}
          </div>
        ) : p.method === 'pix' ? (
          <div style={{ marginTop: 18, textAlign: 'center' }}>
            {qr || p.pix_qr_url ? <img src={qr || p.pix_qr_url || ''} alt="QR Code Pix" style={{ width: 240, height: 240, background: '#fff', borderRadius: 14, padding: 8 }} /> : null}
            <p className="tx2" style={{ fontSize: 14 }}>Abra o app do seu banco, escolha Pix e leia o QR Code, ou use o copia e cola.</p>
            <button className="btn" style={{ width: '100%' }} onClick={() => copy(code, 'Código Pix copiado')}>Copiar código Pix (copia e cola)</button>
            <p className="mut" style={{ fontSize: 12, marginTop: 10 }}>Válido até {p.expires_at ? new Date(p.expires_at).toLocaleString('pt-BR') : '24 horas'}. A confirmação chega aqui sozinha.</p>
          </div>
        ) : p.method === 'boleto' ? (
          <div style={{ marginTop: 18 }}>
            <p className="tx2" style={{ fontSize: 14 }}>Vencimento: {dt(p.expires_at)}. O boleto leva até 3 dias úteis para compensar.</p>
            {p.boleto_line ? <div className="card" style={{ padding: 14, background: 'var(--bg)', wordBreak: 'break-all', fontSize: 14 }}>{p.boleto_line}</div> : null}
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              {p.boleto_line ? <button className="btn" style={{ flex: 1 }} onClick={() => copy(p.boleto_line!, 'Linha digitável copiada')}>Copiar código</button> : null}
              {p.boleto_url ? <a className="btn o" style={{ flex: 1, textAlign: 'center' }} href={p.boleto_url} target="_blank" rel="noreferrer">Abrir boleto (PDF)</a> : null}
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 18 }}>
            <p className="tx2" style={{ fontSize: 14 }}>Você será levado para a página segura da Pagar.me (Stone) para digitar o cartão. Não guardamos os dados do seu cartão.</p>
            {p.checkout_url ? <a className="btn" style={{ display: 'block', textAlign: 'center' }} href={p.checkout_url} target="_blank" rel="noreferrer">Pagar com cartão</a> : null}
          </div>
        )}
      </div>
    </div>
  )
}
