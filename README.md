# Fantasy NBA

Fantasy de NBA para dois jogadores, no estilo Cartola: cada um monta um time fixo de 6 jogadores com a moeda **Hoops**, compra e vende conforme os preços sobem e descem, dá lances nos jogadores do adversário e disputa o ranking de pontos fantasy rodada a rodada.

## Regras do jogo

- **Elenco**: 5 titulares com posição fixa (armador, ala-armador, ala, ala-pivô e pivô) e um sexto homem livre.
- **Dinheiro**: cada jogador começa com 37.500 Hoops. Patrimônio = caixa + lances reservados + valor do elenco.
- **Mercado**: jogador livre se compra direto; jogador que já tem dono só por lance, que o dono pode aceitar ou recusar. Um jogador tem um dono só.
- **Rodadas**: semanais. No horário do primeiro jogo da semana o mercado fecha sozinho e os lances abertos expiram. O admin lança as estatísticas e fecha a rodada.
- **Pontuação**: 1 por ponto, 1,25 por rebote, 1,5 por assistência, 2 por roubo, 2 por bloqueio e -0,5 por turnover.
- **Valorização**: ao fechar a rodada, o preço de quem jogou é recalculado por uma média móvel de desempenho (parâmetros ajustáveis pelo admin).
- **Ranking**: vale pelos pontos fantasy acumulados. O patrimônio é só poder de compra.

## Stack

React, TypeScript, Vite, Tailwind CSS v4, React Router, Zustand e Supabase (Auth, Postgres com RLS e funções, Realtime). Deploy na Vercel.

## Primeiros passos no app

1. Como admin, cadastre os jogadores em **Jogadores > Ferramentas do admin** (um a um ou importando um CSV com `nome,time,posicao,preco`).
2. Vincule as fotos em **Fotos dos jogadores**, informando o ID de cada jogador no site da NBA (o número do link `nba.com/player/ID/nome`).
3. Em **Rodadas**, crie a primeira rodada com o horário do primeiro jogo da semana.
4. Depois dos jogos, lance as estatísticas da semana e feche a rodada.

O **backup** em JSON (Rodadas > Backup e restauração) deve ser baixado de vez em quando.

## Documentação das fases

O passo a passo detalhado de cada fase de construção está em [`docs/historico-das-fases.md`](docs/historico-das-fases.md).
