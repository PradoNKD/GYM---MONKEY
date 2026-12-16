---
title: Modelo de dados
type: nota
tags: [arquitetura, dados, backend]
status: estavel
created: 2026-12-03
updated: 2026-12-16
summary: Cada modelo do Prisma (User, TimeEntry, Group, Membership, WorkoutSession, SessionCorrection, WeeklyGoal, WeeklyResult, Achievement, Exercise, ExerciseSet) com campos-chave, garantias de banco e o porquê.
---

# Modelo de dados

Fonte: `backend/prisma/schema.prisma` (muito comentado — é a melhor fonte do
"porquê") e as migrations em `backend/prisma/migrations/`. Todos os `id` são
UUID; instantes em UTC.

```mermaid
erDiagram
    User ||--o{ TimeEntry : "legado"
    User ||--o{ Membership : ""
    Group ||--o{ Membership : ""
    User ||--o{ WorkoutSession : ""
    Group |o--o{ WorkoutSession : "groupId"
    WorkoutSession ||--o{ SessionCorrection : "trilha"
    User |o--o{ SessionCorrection : "autor"
    User ||--o| WeeklyGoal : ""
    User ||--o{ WeeklyResult : ""
    User ||--o{ Achievement : ""
    User ||--o{ Exercise : "catálogo"
    Exercise ||--o{ ExerciseSet : ""
    WorkoutSession ||--o{ ExerciseSet : ""
```

## User

`name`, `email` (único, minúsculo), `passwordHash` (bcrypt), `role`
(`USER`/`SUPERVISOR`), `active` (padrão **false**), `timezone` (padrão
`America/Sao_Paulo`).

- `active` falso = conta pendente de aprovação
  ([autenticação](../regras/autenticacao-e-aprovacao.md)).
- Timestamps em UTC, agregação no `timezone`. Trocar de fuso esticaria a semana,
  então a alteração seria só do supervisor — **não há rota para isso**.
- Na Fase 0 vira `profiles`, com `id` referenciando `auth.users(id)` (ver
  [No Supabase](#no-supabase)).

## TimeEntry (legado)

`type` (`CHECK_IN`/`CHECK_OUT`), `timestamp`. O modelo original de "ponto": dois
registros soltos. Mantido **como está** desde a v0.9 como auditoria da época
anterior às sessões; `GET /time-entries` é só leitura. `onDelete: Cascade` para a
exclusão de conta apagar de verdade (LGPD) — sem isso o Prisma usaria `Restrict`
e a exclusão falharia para todo mundo.

## Group e Membership

`Group`: `name`, `slug` único (pensado para convite por link na v1.3).
`Membership`: único por `(userId, groupId)`. Modelados **desde a primeira
migration da v0.9**, com um grupo só (`gym-monkey`, criado pela própria
migration, que vinculou todos os usuários existentes): criar e vincular depois,
com dados em produção, sairia caro
([decisão](../decisoes/2026-08-25-grupo-modelado-desde-a-primeira-migration.md)).
Com a v1.3 cancelada, hoje só servem de vínculo.

## WorkoutSession

A entidade que faltava: um treino é uma sessão, não dois registros soltos.
Sem ela não havia onde pendurar duração, regras de integridade nem séries.

| Campo | Por quê |
|---|---|
| `startedAt`, `endedAt`, `durationMin` | Gerados no servidor, nunca aceitos do cliente (exceto pela correção auditada) |
| `status` | `OPEN`, `COMPLETED`, `SHORT`, `AUTO_CLOSED` — ver [sessão de treino](../regras/sessao-de-treino.md) |
| `source` | `APP`, `BACKFILL`, `SYSTEM`, `CORRECTION` |
| `dayKey` | `YYYY-MM-DD` já no fuso do usuário; torna "1 contável por dia" e as agregações um `group by` |
| `groupId` | Desnormalizado para consultas de grupo (placar) não passarem por `Membership` |
| `workoutTypes`, `effort`, `note` | [Fase A](../regras/registro-do-treino-fase-a.md); opcionais, fora de contagem e da trava de correção |

Índices: `(userId, dayKey)`, `(userId, startedAt)`, `(groupId, dayKey)`.
**Garantia só em SQL:** índice único parcial
`WorkoutSession_um_aberto_por_usuario` (`WHERE status = 'OPEN'`), escrito à mão
na migration `20260826174921_add_workout_sessions_and_groups` — o Prisma não
expressa índice parcial, então ele **não aparece no `schema.prisma`**. Atenção
ao portar para o Supabase.

## SessionCorrection

Trilha **somente-append**: `reason`, `authorId` e antes/depois de `startedAt`,
`endedAt` e `status` (nulo = campo não mexido). `authorId` é **anulável com
`ON DELETE SET NULL`**: excluir a conta do autor anonimiza a correção em vez de
bloquear a exclusão ou destruir o rastro. Ver
[correção auditada](../regras/correcao-auditada.md).

## WeeklyGoal

Uma linha por usuário: `meta` (3–6, padrão 3), `metaPendente` e `metaValidaDe`
(a segunda a partir da qual a pendente vale). Separada do resultado porque muda
por vontade da pessoa, enquanto o resultado é consequência dos treinos. Criada na
primeira leitura, não no cadastro.

## WeeklyResult

Fechamento de uma semana, único por `(userId, semanaInicio)` — a idempotência do
fechamento preguiçoso. Guarda o **estado inteiro** depois do fechamento: a linha
mais recente é, sozinha, o estado atual, e a história fica auditável.

- `semanaInicio`/`semanaFim`: segunda e domingo já no fuso (não o número ISO).
- `meta`, `treinos`, `status` (`CUMPRIDA`, `PERDIDA`; `CONGELADA` só no
  histórico), `streakAntes`, `streakDepois`.
- **Colunas legadas** desde 2026-12-03, mantidas mas não mais escritas:
  `reparo`, `congelamentoUsado`, `tokensDepois`, `streakSalva`,
  `cumpridasSeguidas`, `ultimoReparoEm`
  ([fim do congelamento](../decisoes/2026-12-03-fim-do-congelamento-e-reparo.md)).
  Semana nova fica com o padrão; `tokensDepois` passou a ser anulável (nulo =
  "não se aplica").

## Achievement

`code` (do catálogo em `conquistas.ts` — o catálogo vive no código, não no
banco), `kind` (`MARCO`/`RECORDE`), `value` (só recorde), `unlockedAt`,
`seenAt` (nulo = festa pendente). Único por `(userId, code)`. Ver
[conquistas](../regras/conquistas.md). A Fase 1 planeja reaproveitar `RECORDE`
para PRs por exercício.

## Exercise e ExerciseSet

`Exercise`: `name` (como a pessoa escreveu) e `slug` (normalizado), único por
`(userId, slug)` — catálogo por pessoa, unicidade garantida pelo banco.
`ExerciseSet`: `sessionId`, `exerciseId`, `position`, `reps`, `weightG`
(**gramas inteiros**; `null` = peso do corpo). Índice `(exerciseId, createdAt)`
para o gráfico. Desde a Fase 1 (2026-12-16), também `kind` (enum `SetKind`:
`AQUECIMENTO`, `NORMAL`, `DROP`, `FALHA`; padrão `NORMAL`) e `done` (padrão
`true`); a série com `done = false` só existe com o treino aberto. Ver
[séries e cargas](../regras/series-e-cargas-fase-b.md).

## Exclusão e LGPD

Tudo que pertence ao usuário cai em cascata com ele; a trilha de correção perde
só o autor. **Não existe rota de exclusão de usuário** hoje — a cascata está
pronta, a porta não.

## Migrations

| Migration | O que fez |
|---|---|
| `20260818175434_init` | `User`, `TimeEntry` (já em Postgres) |
| `20260824134449_add_role_and_active` | `role`, `active` |
| `20260826174921_add_workout_sessions_and_groups` | v0.9: sessões, grupos, correções, `timezone`, índice parcial, grupo padrão |
| `20260826175243_correcao_autor_anonimizavel` | `authorId` anulável, `SET NULL` |
| `20260826191220_time_entry_cascade_na_exclusao` | cascata de `TimeEntry` |
| `20260828161939_meta_semanal_e_streak_de_semanas` | `WeeklyGoal`, `WeeklyResult` |
| `20260828181025_registro_de_treino_fase_a` | `workoutTypes`, `effort`, `note` |
| `20260831194313_conquistas_marcos_e_recordes` | `Achievement` |
| `20260916192857_registro_de_treino_fase_b` | `Exercise`, `ExerciseSet` |
| `20261203132624_fim_do_congelamento` | `tokensDepois` anulável (nulo = "não se aplica"), fim do congelamento |

Todas aditivas desde a v0.9 (a última só relaxa um `NOT NULL`); aplicadas em produção pelo `npm run release`
(`prisma migrate deploy`) no start do Render.

## No Supabase

Na Fase 0 o schema passa a viver em `supabase/migrations/` (SQL puro). A
primeira, `20261203150000_schema_inicial`, é o estado final das migrations
acima, com estas mudanças:

| O quê | Como fica | Por quê |
|---|---|---|
| `User` | Vira `profiles`; `id` **é** o `auth.users.id` (`ON DELETE CASCADE`); sem `passwordHash` | A senha mora no Supabase Auth; excluir o usuário do Auth apaga tudo da pessoa |
| Cadastro | Gatilho em `auth.users` cria o perfil (`USER`, inativo) e o vínculo ao grupo padrão | Do metadata só se lê o nome: papel e aprovação nunca vêm de quem se cadastra |
| Ids | `uuid` de verdade (eram `TEXT` com UUID) | `profiles.id` precisa casar com `auth.users.id`; a migração copia os mesmos valores |
| Instantes | `timestamptz(3)` (eram `timestamp(3)` em UTC) | Mesma precisão do `Date` do JS; a migração de dados lê os valores antigos como UTC |
| `updatedAt` | Preenchido por gatilho | Era o `@updatedAt` do Prisma, feito no cliente |
| Índice parcial | `WorkoutSession_um_aberto_por_usuario` agora está no schema | No Prisma só existia na migration |
| Índices redundantes | Saíram `WeeklyResult(userId, semanaInicio)` comum, `Achievement(userId)` e `Exercise(userId)` | Os índices únicos compostos já começam pelas mesmas colunas |
| RLS | Ligado em todas as tabelas, sem política | O navegador não lê tabela direto nesta fase; só a Edge Function |

Os nomes das demais tabelas e colunas não mudaram (continuam entre aspas, em
camelCase), para a migração de dados ser uma cópia direta. Datas de calendário
(`dayKey`, `semanaInicio`...) seguem `TEXT` `YYYY-MM-DD`.

Migrations depois da inicial:

| Migration | O que fez |
|---|---|
| `20261216120000_series_tipo_e_feita` | `SetKind`, `ExerciseSet.kind` e `ExerciseSet.done` (Fase 1, aditiva) |

## Relacionadas

- [Rotas da API](rotas-da-api.md)
- [Regras de negócio](../regras/README.md)
