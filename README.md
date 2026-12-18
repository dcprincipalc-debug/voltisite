# VOLTI · Compra programada de iPhone

Site em Next.js + Supabase + Pagar.me (Stone). Clientes criam conta, escolhem o iPhone, pagam por dia, semana ou mês (Pix com QR Code, boleto ou cartão) e recebem o aparelho ao quitar 100%. O dono acompanha tudo no **Painel Ghost** (`/ghost`).

## Passo a passo para colocar no ar

### 1. Supabase (banco de dados e login)
1. Crie uma conta em https://supabase.com e um projeto novo (região São Paulo).
2. Vá em **SQL Editor**, cole todo o arquivo `supabase/schema.sql` e clique em **Run**.
3. Em **Project Settings → API**, copie: `Project URL`, a chave `anon public` e a chave `service_role` (essa é secreta).
4. Em **Authentication → URL Configuration**, coloque o endereço do site (ex.: `https://volti.vercel.app`) em *Site URL*.
5. (Opcional) Em **Authentication → Providers → Email**, desligue *Confirm email* se quiser que a conta funcione sem confirmar o e-mail.

### 2. Pagar.me (Stone)
1. Crie a conta em https://pagar.me e ative Pix, boleto e cartão.
2. Em **Configurações → Chaves**, copie a chave secreta de teste (`sk_test_...`). Depois de testar, troque pela de produção (`sk_...`).
3. **Nunca** cole essa chave em chat, e-mail ou no código. Ela vai só na Vercel (passo 3).
4. Em **Configurações → Webhooks**, crie um webhook para os eventos `order.paid`, `order.payment_failed`, `order.canceled` e `charge.paid` com a URL:
   `https://SEU-SITE/api/webhooks/pagarme?token=UM_TOKEN_QUE_VOCE_INVENTAR`

Sem a chave da Pagar.me o site funciona no **modo manual**: o cliente faz Pix para a chave cadastrada em Configurações e o Ghost confirma.

### 3. Vercel (hospedagem)
1. Entre em https://vercel.com com o GitHub e importe o repositório `volti-site`.
2. Em **Environment Variables**, cadastre (os valores vêm dos passos 1 e 2):

| Nome | Valor |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL do Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave anon public |
| `SUPABASE_SERVICE_ROLE_KEY` | chave service_role (secreta) |
| `PAGARME_SECRET_KEY` | `sk_test_...` (secreta) |
| `PAGARME_WEBHOOK_TOKEN` | o mesmo token inventado no webhook |
| `NEXT_PUBLIC_SITE_URL` | endereço do site, ex.: `https://volti.vercel.app` |

3. Clique em **Deploy**. O link aparece no final e abre em qualquer navegador.

### 4. Criar a sua conta Ghost
1. Abra o site, clique em **Criar conta grátis** e cadastre-se com o seu e-mail.
2. No Supabase, **SQL Editor**, rode:
   ```sql
   update public.profiles set role = 'ghost' where email = 'SEU-EMAIL';
   ```
3. Entre de novo: você cai direto no Painel Ghost.

## Sorteio do mês
Fica desligado até você cadastrar o nº do certificado da SPA/MF (Secretaria de Prêmios e Apostas) em **Ghost → Configurações**. Participa quem pagou 50%+ e está em dia; a VOLTI paga o restante do plano do sorteado com dinheiro da empresa. Valide o regulamento com um advogado antes de ligar.

## Rodar no computador (para desenvolvedores)
```bash
cp .env.example .env.local   # preencha os valores
npm install
npm run dev
```
