'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Bolt, Check, Logo, useSettings } from '@/components/ui'
import { PF, brl, brl0, fmtDur, planCalc, type Freq, type Model } from '@/lib/plan'

const EXTRAS = [0, 5, 10, 20]
const TRUST = ['Dados protegidos pela LGPD', 'Pagamento por Pix, cartão ou boleto', 'Preço travado no contrato', '7 dias para desistir com 100% de volta', 'Sem consulta ao SPC', 'CNPJ [00.000.000/0001-00]']

function Phone({ m, h }: { m: Model; h: number }) {
  return m.photo ? <img src={m.photo} alt="" style={{ height: h, width: 'auto', display: 'block', margin: '0 auto', filter: 'drop-shadow(0 10px 18px rgba(0,0,0,.5))' }} /> : <div style={{ height: h }} />
}
const Step = ({ n, t }: { n: number; t: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
    <span style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--g)', color: '#0A0B0A', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>{n}</span><b>{t}</b>
  </div>
)

export default function Home() {
  const { settings: c } = useSettings()
  const [m, setM] = useState('ip16p')
  const [f, setF] = useState<Freq>('s')
  const [n, setN] = useState(52)
  const [x, setX] = useState(0)
  const model = c.models.find((y) => y.id === m) || c.models[0]
  const base = planCalc(model.price, f, n, 0)
  const r = planCalc(model.price, f, n, x)
  const maxI = Math.max(...c.models.map((y) => planCalc(y.price, f, n, 0).inst))
  const signupHref = `/cadastro?m=${encodeURIComponent(model.id)}&f=${f}&n=${n}`
  const ex = c.models.find((y) => y.id === 'ip16p') || c.models[0]
  const trustRow = TRUST.map((t, i) => <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}><Check />{t}</span>)

  return (
    <div>
      <div style={{ position: 'sticky', top: 0, zIndex: 20, background: 'rgba(10,11,10,.92)', backdropFilter: 'blur(8px)', borderBottom: '1px solid var(--line)' }}>
        <header className="wrap" style={{ paddingTop: 20, paddingBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
          <Logo />
          <nav className="hnav" style={{ display: 'flex', gap: 28, fontSize: 15 }}><a href="#simular" className="tx2">Simular</a><a href="#como" className="tx2">Como funciona</a><a href="#garantias" className="tx2">Garantias</a><a href="#duvidas" className="tx2">Dúvidas</a></nav>
          <div style={{ display: 'flex', gap: 10 }}><Link className="btn o" href="/entrar">Entrar</Link><Link className="btn" href="/cadastro">Criar conta grátis</Link></div>
        </header>
      </div>
      <div className="tx2" style={{ borderBottom: '1px solid var(--line)', background: '#0C0E0C', overflow: 'hidden', fontSize: 13 }}>
        <div className="ticker" style={{ display: 'flex', gap: 28, padding: '11px 0', width: 'max-content' }}>{trustRow}{trustRow}</div>
      </div>

      <section className="wrap hero" style={{ paddingTop: 56, paddingBottom: 64, display: 'flex', gap: 48, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 540px', minWidth: 0 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, border: '1px solid var(--gline)', background: 'var(--gbg)', color: 'var(--g)', fontSize: 13, fontWeight: 600, padding: '8px 14px', borderRadius: 999 }}><span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--g)' }} />Pague por dia, por semana ou por mês · sem juros</div>
          <h1 className="hh1" style={{ fontSize: 68, lineHeight: 1.02, margin: '22px 0 18px', letterSpacing: -1.5 }}>Cada Pix te deixa<br /><span style={{ color: 'var(--g)' }}>mais perto do seu iPhone.</span></h1>
          <p className="tx2" style={{ fontSize: 19, lineHeight: 1.55, margin: '0 0 32px', maxWidth: 540 }}>Escolha o modelo, trave o preço e deposite no seu ritmo, de R$ 5 em diante. Bateu 100%, o aparelho é seu.{c.spa_auth ? ' Ou bateu a metade do valor, você já pode ser contemplado no sorteio do mês.' : ''}</p>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}><Link className="btn" style={{ fontSize: 17, padding: '18px 28px' }} href="/cadastro">Começar agora →</Link><Link className="btn o" style={{ fontSize: 17, padding: '18px 28px' }} href="/entrar">Já tenho conta</Link></div>
          <div className="mut" style={{ display: 'flex', gap: 26, marginTop: 34, flexWrap: 'wrap', fontSize: 14 }}><span>✓ Conta ativa na hora</span><span>✓ 7 dias para desistir</span><span>✓ Reembolso em dinheiro, não em crédito</span></div>
          <p className="mut" style={{ fontSize: 12, marginTop: 14, opacity: .7 }}>* Todos os aparelhos são seminovos.</p>
        </div>
        <div className="hart" style={{ flex: '1 1 400px', minWidth: 0, display: 'flex', justifyContent: 'center', position: 'relative', height: 520 }}>
          <div style={{ position: 'absolute', width: 380, height: 380, borderRadius: '50%', background: 'radial-gradient(circle,rgba(59,255,138,.35),rgba(59,255,138,0) 70%)', top: 60 }} />
          <img src="/img/iphone-18-vinho.webp" alt="iPhone 18 Pro" style={{ position: 'absolute', height: 380, left: 'calc(50% - 295px)', top: 70, transform: 'rotate(-6deg)', filter: 'drop-shadow(0 30px 40px rgba(0,0,0,.6))' }} />
          <div style={{ position: 'relative', left: 70, width: 250, height: 510, borderRadius: 46, background: '#161916', border: '2px solid #2D332E', boxShadow: '0 40px 80px rgba(0,0,0,.6)', padding: 12 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 36, background: '#0D0F0D', position: 'relative', overflow: 'hidden', padding: '56px 18px 18px' }}>
              <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', width: 86, height: 26, borderRadius: 20, background: '#000' }} />
              <div className="mut" style={{ fontSize: 12 }}>Meu objetivo</div><div className="sg" style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>iPhone 18 Pro</div>
              <div className="bar" style={{ marginTop: 22 }}><div style={{ width: '64%' }} /></div>
              <div className="tx2" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 8 }}><span>64% juntado</span><span>faltam 4 meses</span></div>
              <div style={{ marginTop: 22, background: '#141A15', border: '1px solid var(--gline)', borderRadius: 16, padding: 14 }}><div className="mut" style={{ fontSize: 11 }}>Último Pix</div><div className="sg" style={{ fontSize: 24, fontWeight: 700, color: 'var(--g)' }}>+ R$ 50,00</div><div className="mut" style={{ fontSize: 11 }}>confirmado hoje</div></div>
              <Link href="/cadastro" style={{ display: 'block', marginTop: 14, background: 'var(--g)', color: '#0A0B0A', textAlign: 'center', fontWeight: 700, fontSize: 14, padding: 12, borderRadius: 12 }}>Depositar com Pix</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="wrap" style={{ paddingBottom: 80 }}>
        <div className="grid3">
          {(['d', 's', 'm'] as Freq[]).map((k) => {
            const rr = planCalc(ex.price, k, PF[k].terms[1], 0)
            return (
              <div key={k} className="card" style={{ padding: 26, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b className="sg" style={{ fontSize: 22 }}>{PF[k].l}</b><span className="pill p-ok">{k === 'd' ? 'Mais leve' : k === 's' ? 'Mais popular' : 'Mais prático'}</span></div>
                <div className="sg" style={{ fontSize: 34, fontWeight: 700, color: 'var(--g)' }}>{brl(rr.inst)} <span style={{ fontSize: 15, color: 'var(--tx2)' }}>{PF[k].adj}</span></div>
                <div className="mut" style={{ fontSize: 13 }}>Exemplo: {ex.name} em 1 ano</div>
                <div className="tx2" style={{ fontSize: 14, marginTop: 6 }}>+ adiante quando quiser, a partir de R$ 5</div>
              </div>
            )
          })}
        </div>
      </section>

      {c.spa_auth ? (
        <section className="wrap" style={{ paddingBottom: 80 }}>
          <div style={{ border: '1px solid var(--gline)', background: 'var(--gbg)', borderRadius: 24, padding: '28px 32px' }}>
            <h2 style={{ fontSize: 26, margin: '0 0 6px' }}>Sorteio do mês: receba antes</h2>
            <p className="tx2" style={{ margin: 0, lineHeight: 1.55 }}>Todo mês a VOLTI sorteia um cliente com 50% ou mais pago e o plano em dia, e <b style={{ color: 'var(--tx)' }}>paga o restante do iPhone dele</b>. Não sorteado? Seu plano segue normal e o iPhone é seu quando quitar.</p>
            <p className="mut" style={{ fontSize: 12, margin: '8px 0 0' }}>Promoção autorizada · Certificado SPA/MF nº {c.spa_auth}. Consulte o regulamento.</p>
          </div>
        </section>
      ) : null}

      <section id="simular" className="wrap" style={{ paddingBottom: 88 }}>
        <h2 style={{ fontSize: 44, margin: '0 0 8px', textAlign: 'center' }}>Monte o seu plano</h2>
        <p className="tx2" style={{ textAlign: 'center', margin: '0 0 32px', fontSize: 17 }}>Escolha o modelo, como prefere pagar e em quanto tempo.</p>
        <div className="card" style={{ borderRadius: 28, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '28px 32px', borderBottom: '1px solid var(--line)' }}>
            <Step n={1} t="Escolha seu iPhone" />
            <div className="mgrid" style={{ display: 'grid', gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))", gap: 12 }}>
              {c.models.map((y) => {
                const on = y.id === model.id
                return (
                  <button key={y.id} onClick={() => setM(y.id)} style={{ background: on ? 'var(--gbg)' : 'var(--bg)', border: on ? '2px solid var(--g)' : '1px solid var(--line2)', borderRadius: 18, padding: 16, textAlign: 'left', color: 'var(--tx)' }}>
                    <div style={{ background: '#151815', borderRadius: 12, padding: '14px 0', marginBottom: 12 }}><Phone m={y} h={110} /></div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{y.name}</div>
                    <div className="sg" style={{ fontWeight: 700, fontSize: 18, marginTop: 4, color: on ? 'var(--g)' : undefined }}>{brl0(y.price)}</div>
                  </button>
                )
              })}
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 460px', minWidth: 0, padding: '28px 32px', borderRight: '1px solid var(--line)' }}>
              <Step n={2} t="Como prefere pagar?" />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10 }}>
                {(['d', 's', 'm'] as Freq[]).map((k) => {
                  const on = f === k
                  return (
                    <button key={k} onClick={() => { setF(k); setN(PF[k].terms[1]) }} style={{ textAlign: 'left', background: on ? 'var(--g)' : 'transparent', color: on ? '#0A0B0A' : 'var(--tx)', border: '1px solid ' + (on ? 'var(--g)' : 'var(--line2)'), borderRadius: 14, padding: 14 }}>
                      <b style={{ fontSize: 16 }}>{PF[k].l}</b><div style={{ fontSize: 12, marginTop: 4, opacity: 0.8 }}>{k === 'd' ? 'Um Pix pequeno todo dia' : k === 's' ? 'Um Pix por semana' : 'Um Pix por mês'}</div>
                    </button>
                  )
                })}
              </div>
              <div style={{ marginTop: 28 }}>
                <Step n={3} t="Em quanto tempo?" />
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  {PF[f].terms.map((t, i) => (
                    <button key={t} className={'chip' + (n === t ? ' on' : '')} onClick={() => setN(t)}>{t} {PF[f].unit}{f !== 'm' ? <span style={{ opacity: 0.7, fontWeight: 500 }}> · {PF[f].tl[i]}</span> : null}</button>
                  ))}
                </div>
              </div>
              <div style={{ marginTop: 28, display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10 }}>
                {[['Diário, semanal ou mensal', 'Você escolhe o ritmo que cabe no bolso.'], ['Adiante a partir de R$ 5', 'Cada adiantamento encurta o prazo.'], ['Sem multa por atraso', 'Seu plano só anda mais devagar.'], ['Desistiu em 7 dias?', 'Devolvemos 100% por Pix.']].map(([a, b]) => (
                  <div key={a} style={{ border: '1px solid var(--line)', borderRadius: 14, padding: 14 }}><b style={{ fontSize: 14 }}>{a}</b><div className="mut" style={{ fontSize: 13, marginTop: 4 }}>{b}</div></div>
                ))}
              </div>
            </div>
            <div style={{ flex: '1 1 440px', minWidth: 0, padding: '28px 32px', background: '#0E100E' }}>
              <div style={{ background: 'var(--g)', color: '#0A0B0A', borderRadius: 24, padding: '26px 28px' }}>
                <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>{model.photo ? <img src={model.photo} alt="" style={{ height: 72 }} /> : null}<div><b style={{ fontSize: 17 }}>{model.name}</b><div style={{ fontSize: 14, opacity: 0.75 }}>{brl0(model.price)} · sem juros</div></div></div>
                <div style={{ fontSize: 14, marginTop: 20, opacity: 0.75 }}>Sua parcela {f === 'd' ? 'diária' : f === 's' ? 'semanal' : 'mensal'}</div>
                <div className="sg" style={{ fontSize: 48, fontWeight: 700, lineHeight: 1.05 }}>{brl(r.inst)} <span style={{ fontSize: 20 }}>{r.pf.adj}</span></div>
                {x ? <div style={{ fontWeight: 600, marginTop: 6 }}>+ {brl0(x)} de adiantamento {r.pf.adj}</div> : null}
                <div style={{ borderTop: '1px solid rgba(0,0,0,.18)', marginTop: 16, paddingTop: 12, fontWeight: 600, fontSize: 15 }}>Fica pronto em {fmtDur(r.days)} · previsão {r.date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 10, marginTop: 12 }}>
                {[['Por mês, em média', brl0(r.monthly)], ['Pagamentos', r.periods.toLocaleString('pt-BR')], ['Metade em', r.half.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })]].map(([a, b]) => (
                  <div key={a} className="card" style={{ padding: '14px 16px' }}><div className="mut" style={{ fontSize: 12 }}>{a}</div><b style={{ fontSize: 17 }}>{b}</b></div>
                ))}
              </div>
              <div style={{ marginTop: 14, border: '1px dashed var(--gline)', background: 'var(--gbg)', borderRadius: 16, padding: '16px 18px' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <div style={{ width: 40, height: 40, borderRadius: 12, background: 'var(--g)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Bolt /></div>
                  <div className="tx2" style={{ fontSize: 14, lineHeight: 1.55 }}><b style={{ color: 'var(--tx)' }}>Quer chegar antes? Adiante.</b> Some um valor extra {r.pf.adj} e veja o prazo cair. Dentro do app você adianta quando quiser, a partir de R$ 5.</div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  {EXTRAS.map((e) => <button key={e} className={'chip' + (x === e ? ' on' : '')} style={{ padding: '8px 12px', minHeight: 38, fontSize: 13 }} onClick={() => setX(e)}>{e ? `+ ${brl0(e)} ${r.pf.adj}` : 'Sem adiantar'}</button>)}
                </div>
                {x ? <div style={{ marginTop: 10, fontSize: 14, color: 'var(--g)', fontWeight: 600 }}>Adiantando, você recebe {fmtDur(base.days - r.days)} antes.</div> : null}
              </div>
              <div className="mut" style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1, margin: '22px 0 10px' }}>NO MESMO PLANO, OUTROS MODELOS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {c.models.map((y) => {
                  const rx = planCalc(y.price, f, n, 0); const on = y.id === model.id
                  return (
                    <button key={y.id} onClick={() => setM(y.id)} style={{ textAlign: 'left', background: on ? 'var(--gbg)' : 'var(--card)', border: '1px solid ' + (on ? 'var(--gline)' : 'var(--line)'), borderRadius: 14, padding: '12px 16px', color: 'var(--tx)', fontSize: 15 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}><span style={on ? { color: 'var(--g)', fontWeight: 600 } : undefined}>{y.name}</span><b style={on ? { color: 'var(--g)' } : undefined}>{brl(rx.inst)} {rx.pf.adj}</b></div>
                      <div className="bar" style={{ height: 6 }}><div style={{ height: 6, width: Math.round((rx.inst / maxI) * 100) + '%' }} /></div>
                    </button>
                  )
                })}
              </div>
              <Link className="btn" style={{ display: 'block', textAlign: 'center', marginTop: 18, padding: 17, fontSize: 16 }} href={signupHref}>Começar meu plano →</Link>
              <p className="mut" style={{ fontSize: 12, textAlign: 'center', margin: '10px 0 0', lineHeight: 1.5 }}>Sem juros e sem bônus. O preço fica travado quando você escolhe o aparelho.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="como" className="wrap" style={{ paddingBottom: 88 }}>
        <h2 style={{ fontSize: 44, margin: '0 0 8px', textAlign: 'center' }}>Como funciona?</h2>
        <p className="tx2" style={{ textAlign: 'center', margin: '0 0 32px', fontSize: 17 }}>Quatro passos, sem letra miúda.</p>
        <div className="g4" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 18 }}>
          {[['M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2', 'Escolha o modelo', 'O preço fica travado no seu contrato.'], ['M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6', 'Pague no seu ritmo', 'Por dia, por semana ou por mês.'], ['M13 2 4 14h7l-1 8 9-12h-7z', 'Adiante quando quiser', 'A partir de R$ 5, o prazo encurta.'], ['M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3', 'Bateu 100%?', 'O iPhone é seu.']].map(([d, t, b]) => (
            <div key={t} className="card" style={{ padding: 28, textAlign: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: 18, background: 'var(--g)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 18px' }}><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0A0B0A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg></div>
              <h3 style={{ fontSize: 19, margin: '0 0 8px' }}>{t}</h3><p className="tx2" style={{ margin: 0, lineHeight: 1.5 }}>{b}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="garantias" className="wrap" style={{ paddingBottom: 88 }}>
        <div className="card" style={{ borderRadius: 28, padding: 44, display: 'flex', gap: 40, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 520px', minWidth: 0 }}>
            <h2 style={{ fontSize: 40, margin: '0 0 12px' }}>Não é banco. Não é investimento. <span style={{ color: 'var(--g)' }}>É o seu iPhone.</span></h2>
            <p className="tx2" style={{ margin: '0 0 22px', lineHeight: 1.6, fontSize: 16 }}>A VOLTI é uma compra programada: você paga antes e recebe o aparelho quando completa o valor. O dinheiro não rende, mas também não tem juros, taxa de adesão ou mensalidade.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {['Preço travado no momento da escolha', 'Sem juros, sem mensalidade e sem bônus que prende o seu dinheiro', 'Cancelou? Você recebe em dinheiro por Pix, não em crédito interno', `Taxa de cancelamento clara (${c.cancel_fee_pct}% após 7 dias) mostrada antes do primeiro pagamento`, 'Contrato simples, com versão e data'].map((t) => <div key={t} style={{ display: 'flex', gap: 10 }}><Check /><span>{t}</span></div>)}
            </div>
          </div>
          <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', justifyContent: 'center' }}>
            <div style={{ width: 260, height: 260, borderRadius: 40, background: 'var(--g)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 120px rgba(59,255,138,.25)' }}><svg width="110" height="110" viewBox="0 0 24 24" fill="none" stroke="#0A0B0A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></svg></div>
          </div>
        </div>
      </section>

      <section id="duvidas" className="wrap" style={{ paddingBottom: 88 }}>
        <h2 style={{ fontSize: 40, margin: '0 0 24px' }}>Dúvidas frequentes</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[['Preciso de cartão de crédito ou análise de crédito?', 'Não. Você paga por Pix, boleto ou cartão, e não consultamos seu nome.'], ['Posso pagar por dia?', 'Pode. Você escolhe diário, semanal ou mensal ao montar o plano.'], ['E se eu ficar um tempo sem pagar?', 'Nada de multa. Seu plano só fica parado até o próximo pagamento.'], ['Quando eu recebo?', `Quando completar 100%. O envio começa em até ${c.delivery_days} dias úteis.`]].map(([q, a]) => (
            <div key={q} className="card" style={{ padding: '20px 24px' }}><b>{q}</b><p className="tx2" style={{ margin: '8px 0 0' }}>{a}</p></div>
          ))}
        </div>
      </section>

      <section style={{ background: 'var(--g)', color: '#0A0B0A', padding: '72px 32px', textAlign: 'center' }}>
        <h2 style={{ fontSize: 48, margin: '0 0 12px' }}>Pronto para começar?</h2>
        <p style={{ fontSize: 18, margin: '0 0 30px', opacity: 0.8 }}>Crie sua conta grátis e faça o primeiro pagamento quando quiser.</p>
        <Link className="btn" style={{ background: '#0A0B0A', color: 'var(--g)', fontSize: 17, padding: '18px 32px' }} href="/cadastro">Criar minha conta grátis →</Link>
      </section>
      <footer className="mut" style={{ padding: 32, textAlign: 'center', fontSize: 13, lineHeight: 1.6 }}>VOLTI · Compra programada de smartphones · CNPJ [00.000.000/0001-00]<br />VOLTI não é banco, consórcio ou investimento. iPhone é marca da Apple Inc.; não somos afiliados à Apple.</footer>
    </div>
  )
}
