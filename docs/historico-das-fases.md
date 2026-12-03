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

---

# Fase 2: jogadores

1. No SQL Editor do Supabase, rode `supabase/fase2.sql`.
2. Entre no app como admin e abra a aba **Jogadores**.
3. Cadastre um a um pelo formulário, ou use **Importar em lote** (JSON ou CSV com as colunas `nome,time,posicao,preco`). O arquivo `supabase/exemplo-jogadores.csv` mostra o formato; os dois jogadores dele são só ilustração, confira time, posição e preço antes de usar.
4. Regras do preço: múltiplos de 100, entre 3.000 e 12.000. Posição: PG, SG, SF, PF ou C. Time: sigla (LAL, BOS...).
5. Jogador não é apagado: ele é desativado, para não quebrar elencos das próximas fases.

**Pronto quando:** o pool de 60 a 100 jogadores está cadastrado com preços.

---

# Fase 3: elenco e mercado

1. No SQL Editor do Supabase, rode `supabase/fase3.sql`. Cada conta recebe uma carteira de 37.500.
2. Na aba **Jogadores** (o mercado), compre jogadores livres: **Comprar** coloca o jogador na vaga da posição dele e **6º homem** coloca na vaga livre.
3. Na aba **Elenco**, veja o seu time (caixa, valor do elenco e patrimônio), venda jogadores pelo preço atual e acompanhe o elenco do adversário.
4. Compra e venda rodam em funções do banco, então nunca ficam pela metade, e o banco impede que um jogador tenha dois donos.

Por enquanto o mercado fica sempre aberto; o travamento por rodada entra na Fase 5.

**Pronto quando:** cada um monta seus 6 jogadores dentro do orçamento e nenhum jogador aparece nos dois times.

---

# Fase 4: lances

1. No SQL Editor do Supabase, rode `supabase/fase4.sql`.
2. Na aba **Jogadores**, jogadores que já têm dono mostram **Dar lance**. Você escolhe o valor (igual ou maior que o preço atual) e a vaga que vai receber o jogador. O valor sai do seu caixa e fica reservado no lance.
3. A aba **Lances** mostra os lances recebidos (Aceitar ou Recusar), os enviados (Cancelar) e o histórico. O menu mostra quantos lances recebidos estão esperando resposta.
4. Aceitar troca jogador e dinheiro numa operação só: o dono recebe o valor do lance (o lucro, se o jogador valorizou). Recusar ou cancelar devolve a reserva.
5. Enquanto um lance estiver aberto, o jogador não pode ser vendido ao mercado e a vaga de destino não pode ser comprada direto.

A expiração por travamento de rodada entra na Fase 5 (a função `expire_open_bids` já existe).

**Pronto quando:** um lance aceito transfere jogador e dinheiro, e um recusado devolve a reserva.

---

# Fase 5: rodadas e pontuação

1. No SQL Editor do Supabase, rode `supabase/fase5.sql`.
2. Como admin, abra a aba **Rodadas** e crie a rodada (número, segunda-feira de início e o horário do primeiro jogo da semana, que é o travamento).
3. Quando o horário de travamento passa, o **mercado fecha sozinho**: ninguém compra, vende ou dá lance, e os lances abertos expiram e devolvem a reserva. O banco garante isso, não só a tela.
4. Depois dos jogos, entre na rodada e lance as estatísticas da semana de cada jogador (jogos, PTS, REB, AST, STL, BLK, TOV, somando os jogos da semana). Dá para importar em lote: **Baixar modelo** gera uma planilha com todos os jogadores ativos para você preencher e colar de volta. Linhas zeradas são ignoradas.
5. Clique em **Fechar rodada**. O app registra a pontuação de cada vaga dos dois elencos (pontos fantasy pela fórmula do DraftKings) e o mercado reabre.
6. Se corrigir uma estatística depois de fechar, use **Recalcular pontos**.

**Pronto quando:** o admin lança uma semana de estatísticas e a pontuação de cada time aparece sozinha.

---

# Fase 6: valorização automática

1. No SQL Editor do Supabase, rode `supabase/fase6.sql`.
2. Ao **fechar uma rodada**, o app recalcula o preço de todo jogador que jogou nela (jogos maiores que zero):
   - média nova = 70% da média antiga + 30% da média de pontos fantasy por jogo da rodada;
   - preço = média nova × fator (200 por padrão), arredondado para múltiplos de 100, entre 3.000 e 12.000, mudando no máximo 1.000 por rodada;
   - na primeira vez, a média antiga é o preço cadastrado dividido pelo fator, então o preço inicial que você definiu entra no cálculo.
3. Quem não jogou na rodada mantém o preço. Se você editar o preço de um jogador na mão, a média dele recomeça a partir desse preço.
4. Na aba **Rodadas**, o painel **Parâmetros de valorização** (só admin) ajusta fator, peso da rodada e variação máxima. Valem a partir do próximo fechamento.
5. A variação (▲ ▼) aparece nas abas Jogadores e Elenco, e cada rodada fechada mostra a lista de quem subiu e quem caiu.

A valorização usa as estatísticas que estavam lançadas no fechamento. Corrigir uma estatística depois recalcula os pontos da rodada, mas não refaz os preços.

**Pronto quando:** fechar uma rodada atualiza todos os preços e os patrimônios.

---

# Visual novo (tema escuro)

A interface foi refeita em tema escuro: tokens de cor e componentes (`card`, `btn`, `input`, `chip`, `link`) ficam em `src/index.css`, então ajustar a paleta é mexer só ali. Fontes: Archivo (títulos e texto) e JetBrains Mono (preços e estatísticas).

---

# Fotos dos jogadores

1. No SQL Editor do Supabase, rode `supabase/fotos.sql`.
2. A foto vem do CDN da NBA e depende do **ID do jogador**: é o número no link da página dele (`nba.com/player/2544/lebron-james` → `2544`).
3. Como informar o ID:
   - jogador a jogador: no formulário do admin, campo **ID ou link da NBA** (aceita o número ou o link inteiro);
   - em lote, só as fotos: **Ferramentas do admin > Fotos dos jogadores**, com **Baixar modelo** (nome;time;id). Isso não mexe em preços;
   - junto com a importação de jogadores: coluna opcional `nba_id` no CSV.
4. A foto aparece no **Elenco**. Sem ID, ou se a imagem não carregar, o app mostra as iniciais do jogador.

---

# Fase 7: ranking, histórico, tempo real e backup

1. No SQL Editor do Supabase, rode `supabase/fase7.sql`. Ele também liga o tempo real nas tabelas do jogo (se o Supabase reclamar da publicação `supabase_realtime`, ative Realtime nas tabelas em *Database > Replication*).
2. **Ranking**: pontos fantasy acumulados das rodadas fechadas, com média por rodada, rodadas vencidas, patrimônio e a pontuação rodada a rodada. O ranking vale pelos pontos; o patrimônio é só poder de compra.
3. **Histórico**: todas as compras, vendas e trocas por lance dos dois jogadores, com o resumo do que você comprou e vendeu.
4. **Tempo real**: quando o outro jogador compra, vende, dá lance ou o admin fecha uma rodada, as telas atualizam sozinhas. Ao voltar para a aba (ou ao desbloquear o celular), o app recarrega os dados.
5. **Backup** (só admin, na aba Rodadas): *Baixar backup* gera um JSON com todos os dados do jogo. *Restaurar* substitui tudo pelo conteúdo do arquivo, numa operação só (se algo falhar, nada muda). Logins e perfis não entram no backup, então restaure sempre no mesmo projeto Supabase. Baixe um backup antes de qualquer restauração.
6. **Hoops**: o nome da moeda aparece por extenso em caixa, patrimônio, preços, lances e variações.

**Pronto quando:** dá para jogar uma temporada inteira sem mexer direto no banco.

---

# Visual 2 (quadra à noite) e fotos pelo próprio domínio

- O visual foi refeito: fundo azul-marinho de quadra à noite, giz como cor de ação, dourado de placar só para pontos e destaques, Big Shoulders Display nos títulos e Barlow no texto. O Elenco agora mostra uma meia-quadra com cada jogador na sua posição.
- As fotos e as logos passam a ser pedidas ao próprio app (`/headshots/ID` e `/logos/ID`), e o `vercel.json` repassa para o CDN da NBA. Isso evita bloqueios de navegador e de rede. Se o caminho do app falhar, o app tenta o CDN direto e, por fim, mostra iniciais ou sigla.
- É preciso **fazer o deploy de novo na Vercel** para o `vercel.json` valer. Em desenvolvimento (`npm run dev`) o `vite.config.ts` faz o mesmo papel.
- Em Jogadores > Ferramentas do admin > Fotos dos jogadores, o painel mostra quantos jogadores já têm ID cadastrado.

---

# Visual 3 (design do carrossel)

- O app inteiro segue o design de carrossel do Matheus: fundo azul royal em degradê com pontilhado, Poppins, painéis de vidro com os cantos de cima cortados, controles e botões em pílula, navegação em caixa-alta espaçada.
- **Elenco** é o carrossel: um cartão por vaga (armador, ala-armador, ala, ala-pivô, pivô e sexto homem), com a foto grande vazando pelo topo, selo do time, nome em destaque e, embaixo, preço, variação e o botão de vender. Dá para arrastar, clicar nos cartões, usar as setas do teclado ou os botões ‹ ›. Vaga livre aparece como cartão tracejado. Sem autoplay, para não trocar o cartão no meio de uma venda.
- As fotos grandes (1040x760) passam pelo próprio app (`/headshots-lg/ID`, via `vercel.json`) e, se falharem, o app tenta o CDN da NBA direto e depois mostra as iniciais. Faça o deploy de novo na Vercel.
- Em Jogadores, cada linha ganhou a foto pequena do jogador.
