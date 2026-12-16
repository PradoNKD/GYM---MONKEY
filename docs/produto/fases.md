---
title: Fases do produto
type: nota
tags: [produto, supabase, treino, gamificacao]
status: estavel
created: 2026-12-03
updated: 2026-12-16
summary: Fase 0 (Supabase e fim do congelamento), Fase 1 (rotinas estilo Hevy) e Fase 2 (APEX — XP, níveis, missões e ranking), nesta ordem.
---

# Fases do produto

Escopo decidido pelo dono do produto em **2026-12-03**. Três frentes, nesta
ordem. A ordem não é estética: rotinas escritas no Nest teriam de ser reescritas
logo depois da migração, e cada regra retirada antes dela é uma regra a menos
para portar. Fonte: seção *Novo escopo* do [PRÓXIMOS PASSOS](../PROXIMOS-PASSOS.md).

## Decisões que não se re-discutem

| Tema | Decisão |
|---|---|
| Deploy | [Supabase híbrido](../decisoes/2026-12-03-supabase-hibrido.md): Postgres + Auth em São Paulo, uma Edge Function `api` em `sa-east-1`. Sai Render e Neon |
| Ambiente de dev | Dois projetos Supabase na nuvem (`gym-monkey-dev` e `gym-monkey`), sem Docker; testes de SQL e das funções contra o Postgres local |
| Congelamento e reparo | [Saem](../decisoes/2026-12-03-fim-do-congelamento-e-reparo.md). Semana não cumprida zera a streak |
| Histórico | Semanas `CONGELADA` antigas ficam como estão; a regra nova vale da primeira semana fechada depois do deploy |
| Streaks | Ficam: streak de semanas, meta semanal, streak diária como recorde, marcos, mapa do ano, modo recomeço |
| Marca | **APEX** ([2026-12-14](../decisoes/2026-12-14-apex-xp-niveis-e-ranking.md)), em português |
| Social | Grupo fechado, com aprovação do supervisor. Ranking mensal entre os usuários por dias ativos e missões, com apelido e títulos ([APEX](../decisoes/2026-12-14-apex-xp-niveis-e-ranking.md)); nada de feed, chat ou grupo |
| Foto | Continua sem foto ([restrição 3](restricoes-permanentes.md), LGPD) |

## Reestruturação APEX — andamento

Ordem confirmada com o dono em 2026-12-14
([decisão](../decisoes/2026-12-14-ordem-da-reestruturacao-apex.md)):

| # | Etapa | Situação |
|---|---|---|
| 1 | Trocar o CI: sai o Nest, entra a função `api` (Deno + Postgres 17) | **feito** (PR #27, 2026-12-14) |
| 2 | Troca de marca para APEX ([identidade visual](../decisoes/2026-12-14-identidade-visual-apex.md)) | **feito** (PR #30, 2026-12-14) |
| 3 | Fase 1 — treinos no estilo Hevy ([plano](../decisoes/2026-12-16-plano-da-fase-1.md), [revisão](../decisoes/2026-12-16-fase-1-revista-sugestoes-e-esforco.md)) | **em andamento** (seis PRs; o 1 já na produção, falta o merge) |
| 4 | Fase 2 — APEX: XP e níveis → missões → ranking | a fazer |
| — | Faxina: apagar `backend/` e o código antigo; reescrever o `README.md` da raiz | por volta de 21/12, depois do backup do Neon |

## Fase 0 — Supabase e fim do congelamento

**Por quê.** Medido em 2026-12-03: **77,7 s** no primeiro `/health` (servidor
dormindo) e ~400 ms acordado. O Render não tem região na América do Sul; a API
está no Oregon e o banco em São Paulo
([pesquisa](../pesquisas/hospedagem-e-supabase.md)).

**Arquitetura-alvo.**

- Postgres do Supabase em `sa-east-1`; schema em `supabase/migrations` (SQL)
  partindo do Prisma atual. `User` vira `profiles`, com `id` referenciando
  `auth.users(id)`.
- Supabase Auth com e-mail e senha; `supabase-js` renova o token de 1 h.
  *Confirm email* desligado (o SMTP padrão só entrega para a equipe do projeto,
  e `active` já é o portão). Política de senha configurada no painel.
- **Uma** Edge Function `api` (Hono) com as mesmas rotas de hoje — várias
  leituras escrevem (`GET /sessions` fecha sessões abandonadas, semanas e
  conquistas), então o navegador não lê tabela direto. RLS ligado sem política
  para `anon`.
- Services reescritos com **Drizzle** (Prisma não roda no Deno), pooler de
  transação na porta 6543 com `prepare: false`.
- Regras puras (`semanas.ts`, `conquistas.ts`, `regras.ts`, `tempo.ts`,
  `mapa.ts`, `registro.ts`, `exercicios.ts`) vão quase sem mudança para
  `supabase/functions/_shared/`, com os testes.

**Passos.**

1. Remover congelamento e reparo no backend e no front, com testes (pode subir
   antes da migração) — **feito no código em 2026-12-03**, falta subir.
2. Instalar Deno (portátil) e a CLI do Supabase.
3. Criar os projetos em `sa-east-1` — **o dono faz** (conta, projetos, chaves).
4. Migrations SQL aplicadas no `dev`.
5. Portar os services para a função `api` com Drizzle; e2e sobem o app Hono no
   Deno contra o Postgres local. **Feito no código em 2026-12-11**: todas as
   rotas do Nest na função (sessões, semanas, conquistas, exercícios, painel do
   supervisor e ponto antigo), mais `/auth/me`; os e2e do Nest portados, 36
   suítes verdes. Publicada no `dev`: cerca de 2,2 s com a função fria e
   50–100 ms com ela quente.
6. Front: `supabase-js` no login/cadastro/logout e a API apontando para a
   função. **Feito em 2026-12-14** (ver o diário do dia), com o teste de ponta
   a ponta no `dev` usando uma conta de verdade.
7. ~~Migração de dados do Neon.~~ **Cancelado em 2026-12-14: a produção começa
   do zero**, sem copiar usuários nem histórico (ver o diário do dia). Quem usa
   hoje cria conta de novo; a primeira conta vira supervisor por SQL, feito
   pelo dono.
8. Corte: migrations e função `api` na produção, `config push` da produção,
   variáveis do Pages (`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`, apagar
   `VITE_API_URL`) e merge da `fase-0/supabase` na `main`. Antes de desligar o
   Neon, **backup (dump) pelo console dele**. Render e Neon desligados só depois
   de uma semana estável. **Corte feito em 2026-12-14** (PR #25); falta o
   primeiro supervisor na produção e, depois de uma semana, desligar Render e
   Neon.

**Riscos.** Projeto free pausa após 7 dias sem requisições (o `dev` vai pausar);
limites de 500 MB de banco, 500 mil invocações/mês e 2 s de CPU por requisição;
cold start da Edge Function a medir no `dev` antes do corte.

## Fase 1 — Treinos no estilo Hevy

Construída sobre a [Fase B](../regras/series-e-cargas-fase-b.md). Entregue em
seis PRs, nesta ordem ([plano](../decisoes/2026-12-16-plano-da-fase-1.md) e
[revisão](../decisoes/2026-12-16-fase-1-revista-sugestoes-e-esforco.md),
ambos de 2026-12-16):

| # | PR | Situação |
|---|---|---|
| 1 | Séries com tipo, ✓ e coluna ANTERIOR | PR #32, aprovado pelo revisor; migration e função (versão 3) na produção em 2026-12-16; falta o merge |
| 2 | Exercícios sugeridos por grupo, no "+ Exercício" do treino e no cartão ao finalizar; observação curta; sai o esforço de 1 a 5 | a fazer |
| 3 | Rotinas (fichas), com nota por exercício e salvar treino como rotina | a fazer |
| 4 | Treino pela rotina: descanso automático, topo com duração e volume, trocar e reordenar | a fazer |
| 5 | Recordes por exercício, com aviso no treino | a fazer |
| 6 | Resumo ao finalizar, para compartilhar, com a intensidade calculada | a fazer |

Regras do dono: meta de repetições como número ou faixa (`10` ou `8-12`); série
sem ✓ é descartada com aviso ao finalizar, e só série com ✓ conta para volume,
recorde e XP; a intensidade do treino é calculada pela carga perto do recorde,
em vez de a pessoa dar nota ao próprio esforço. O que cada PR pede:

1. **Tipo de série:** aquecimento, normal, drop, falha. Aquecimento fica fora de
   volume e recordes. Cada série tem ✓, e a coluna **ANTERIOR** mostra a última
   vez.
2. **Sugestões por grupo:** lista base de exercícios por grupo muscular, só com
   nomes (nunca séries, repetições ou carga). Abre no "+ Exercício" do treino
   em andamento e no cartão ao finalizar, com botões por grupo, busca e os
   exercícios da própria pessoa primeiro. Digitar um nome continua livre.
3. **Rotinas (fichas):** nome, exercícios em ordem, meta de séries × reps
   (número ou faixa; carga opcional), nota fixa por exercício. Criar do zero ou
   salvar um treino feito como rotina.
4. **Treino pela rotina** é o check-in: séries montadas, um ✓ por série,
   **descanso automático** ao marcar ✓ (configurável por exercício), topo com
   duração, séries feitas e volume, trocar e reordenar exercício. Vibra ao
   marcar ✓ só no Android: no iPhone o site não vibra nem avisa com a tela
   bloqueada.
5. **Recordes por exercício** com aviso durante o treino: maior carga, 1RM
   estimado (Epley), maior volume — reaproveitando `Achievement` (`RECORDE`).
6. **Resumo ao finalizar:** duração, séries, volume, PRs e intensidade (leve,
   moderado ou intenso) — o comprovante compartilhável pendente desde a v1.1.

Depois da Fase 1: supersérie e calculadoras de anilhas e de aquecimento.

A [restrição 4](restricoes-permanentes.md) (CREF) segue atendida: a pessoa monta
a própria ficha, e a lista base só sugere nomes.

## Fase 2 — APEX: XP, níveis, missões e ranking

Regras em [APEX — marca, XP, níveis e ranking](../decisoes/2026-12-14-apex-xp-niveis-e-ranking.md)
(2026-12-14). Depende da Fase 1: tipos de série, coluna anterior e recordes são
a matéria-prima do XP. Ordem:

1. **XP e níveis**: XP por treino, série de trabalho, progresso e recorde;
   nível 1 → 2 com 1.000 XP e +500 por nível.
2. **Missões** diárias e semanais, e **desafios mensais**.
3. **Ranking mensal** por dias ativos + missões, com apelido e títulos (Final
   Boss, Dinossauro, Tubarão, Águia, Hunter, Rookie, Frango).

A **troca de marca** (nome, mascote, cores, ícone do PWA) pode andar em
paralelo. O teto de **1 treino contável por dia** continua valendo. A ideia do
*.md* de conceito do dono ainda vai ser cruzada com este plano.

## Relacionadas

- [Supabase híbrido](../decisoes/2026-12-03-supabase-hibrido.md)
- [Fim do congelamento e do reparo](../decisoes/2026-12-03-fim-do-congelamento-e-reparo.md)
- [Gamificação solo e sem foto](../decisoes/2026-12-03-gamificacao-solo-sem-foto.md)
- [Deploy atual](../arquitetura/deploy-atual.md) — o que a Fase 0 substitui
- [Ordem da reestruturação para o APEX](../decisoes/2026-12-14-ordem-da-reestruturacao-apex.md)
- [Diário de 2026-12-03](../diario/2026-12-03.md)
