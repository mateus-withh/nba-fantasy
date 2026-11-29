# Fantasy NBA | Fase 1: fundação e login

## Passo a passo

1. **Supabase**: crie um projeto novo. Em *SQL Editor*, rode o arquivo `supabase/schema.sql`.
2. **Usuários**: em *Authentication > Users > Add user*, crie os dois logins (e-mail e senha, com "Auto Confirm User" marcado).
3. **Admin**: no SQL Editor, rode o `update` comentado no final do `schema.sql` com o seu e-mail.
4. **Variáveis**: copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (em *Project Settings > API*).
5. **Rodar**: `npm install` e depois `npm run dev`.
6. **Deploy**: suba o código para um repositório novo no GitHub, importe na Vercel e cadastre as mesmas duas variáveis de ambiente.

## Critério de pronto da Fase 1

Os dois entram com o próprio login, cada um vê o seu perfil e o app reconhece quem é o admin.
