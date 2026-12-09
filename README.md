# Fantasy NBA

Fantasy de NBA para dois jogadores, no estilo Cartola: cada um monta um time fixo de 6 jogadores com a moeda **Hoops**, compra e vende conforme os preços sobem e descem, dá lances nos jogadores do adversário e disputa o ranking de pontos fantasy rodada a rodada.

## Regras do jogo

- **Elenco**: 5 titulares com posição fixa (armador, ala-armador, ala, ala-pivô e pivô) e um sexto homem livre.
- **Dinheiro**: cada jogador começa com 37.500 Hoops. Patrimônio = caixa + lances reservados + valor do elenco.
- **Mercado**: jogador livre se compra direto; jogador que já tem dono só por lance, que o dono pode aceitar ou recusar. Um jogador tem um dono só.
- **Rodadas**: semanais. No horário do primeiro jogo da semana o mercado fecha sozinho e os lances abertos expiram. O admin lança as estatísticas e fecha a rodada.
- **Pontuação**: pontos fantasy com pesos por posição (armadores valorizam mais as assistências e descontam menos os erros, alas valorizam os pontos, pivôs e alas-pivôs valorizam os rebotes). O admin ajusta os pesos em Rodadas.
- **Valorização**: ao fechar a rodada, o preço de quem jogou é recalculado por uma média móvel de desempenho (parâmetros ajustáveis pelo admin).
- **Ranking**: vale pelos pontos fantasy acumulados. O patrimônio é só poder de compra.

## Stack

React, TypeScript, Vite, Tailwind CSS v4, React Router, Zustand e Supabase (Auth, Postgres com RLS e funções, Realtime). Deploy na Vercel.

## Como rodar

1. Crie um projeto no [Supabase](https://supabase.com).
2. No **SQL Editor**, rode os arquivos de `supabase/` **nesta ordem**: `schema.sql`, `fase2.sql`, `fase3.sql`, `fase4.sql`, `fase5.sql`, `fase6.sql`, `fotos.sql`, `fase7.sql`, `fase8.sql`, `fase11.sql`, `fase12.sql`, `fase13.sql`.
3. Em **Authentication > Users**, crie os dois logins (e-mail e senha, com "Auto Confirm User" marcado).
4. Defina o admin: rode o `update` comentado no final do `schema.sql` com o seu e-mail.
5. Copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (em *Project Settings > API*).
6. `npm install` e depois `npm run dev`.

## Deploy

Importe o repositório na Vercel e cadastre as mesmas duas variáveis de ambiente. O `vercel.json` já cuida de duas coisas: o roteamento da aplicação de página única e o repasse das fotos e logos da NBA (`/headshots`, `/headshots-lg` e `/logos`) pelo próprio domínio. Em desenvolvimento, o `vite.config.ts` faz o mesmo papel.

## Primeiros passos no app

1. Como admin, cadastre os jogadores em **Jogadores > Ferramentas do admin** (um a um ou importando um CSV com `nome,time,posicao,preco`).
2. Vincule as fotos em **Fotos dos jogadores**, informando o ID de cada jogador no site da NBA (o número do link `nba.com/player/ID/nome`).
3. Em **Rodadas**, crie a primeira rodada com o horário do primeiro jogo da semana.
4. Depois dos jogos, lance as estatísticas da semana e feche a rodada.

O **backup** em JSON (Rodadas > Backup e restauração) deve ser baixado de vez em quando.

## Documentação das fases

O passo a passo detalhado de cada fase de construção está em [`docs/historico-das-fases.md`](docs/historico-das-fases.md).
