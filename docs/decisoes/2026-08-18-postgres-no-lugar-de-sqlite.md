---
title: Postgres no lugar de SQLite
type: decisao
tags: [dados, infra, testes]
status: vigente
date: 2026-08-18
created: 2026-12-03
updated: 2026-12-03
summary: Dev, testes e CI passam a rodar em PostgreSQL, o mesmo motor da produção, em vez de SQLite.
---

# Postgres no lugar de SQLite

## Contexto

O backend nasceu com Prisma sobre SQLite. O passo 2 do deploy definiu que a
produção usaria Postgres gerenciado (Neon). Commit `9545c37`.

## Decisão

- `provider = "postgresql"` no `schema.prisma`, com uma migration nova, nativa
  do Postgres (enum de verdade, `TIMESTAMP(3)`), no lugar da migration SQLite.
- Testes contra Postgres: banco local `gym_monkey_test` via `TEST_DATABASE_URL`
  e, no CI, um container de serviço.
- `pretest:e2e` passa a ser `prisma migrate deploy` (idempotente), **não**
  `migrate reset`: os testes usam e-mails únicos por execução e não dependem de
  banco zerado.

## Por quê

"Testar contra o mesmo motor evita o clássico 'passou no SQLite, quebrou no
Postgres'" (mensagem do commit). Pelo mesmo motivo, em 2026-08-24 o CI subiu de
`postgres:17` para `postgres:18`, o major do Neon (`8f17d34`).

## Alternativas consideradas

A fonte não registra alternativas além de manter o SQLite.

## Consequências

- Rodar localmente exige um Postgres (ver [ambiente local](../arquitetura/ambiente-local.md)).
- O local ficou em 17 enquanto CI e produção estão em 18.
- Na [Fase 0](../produto/fases.md) o banco continua Postgres (Supabase).

## Relacionadas

- [Stack gratuita](2026-08-18-stack-gratuita-pages-render-neon.md)
- [Testes e CI](../arquitetura/testes-e-ci.md)
