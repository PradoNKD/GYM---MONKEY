---
title: NestJS 12 e Prisma 7 adiados
type: decisao
tags: [backend, infra]
status: vigente
date: 2026-09-02
created: 2026-12-03
updated: 2026-12-03
summary: Os PRs #7 e #9 do Dependabot (NestJS 12, Prisma 7) foram fechados — quebravam o build e não pagavam nada em segurança.
---

# NestJS 12 e Prisma 7 adiados

## Contexto

Dos 8 PRs do Dependabot de 2026-09-02, cada um testado com os comandos do CI, o
#7 (produção do backend: NestJS 12, Prisma 7) e o #9 (dev do backend: NestJS 12,
Jest 30, TS 7) quebravam — o CI do #7 fechou em `failure`.

## Decisão

Fechar #7 e #9, com o motivo registrado em cada PR. "Não é agora."

## Por quê

- **NestJS 12:** o `@nestjs/throttler` mais novo (6.5.0) declara peer
  `@nestjs/common` só até `^11`. Ele não é removível — é o
  [rate limit do login](2026-08-27-rate-limit-do-login-por-conta.md). Forçar com
  `--legacy-peer-deps` arriscaria o limitador parar calado.
- **Prisma 7:** removeu `datasource.url` do schema; a URL vai para
  `prisma.config.ts` e o `PrismaClient` precisa de `adapter` — mexe no
  `PrismaService`, no e2e, no script de semear e no `migrate deploy`. Pior: um
  `prisma.config.ts` na raiz do backend entraria na compilação e o
  `dist/main.js` viraria `dist/src/main.js`, derrubando a API (a mesma armadilha
  de 2026-08-24).
- E o Prisma 7 **não** resolve o aviso de `deepmerge-ts`: custa código e não paga
  nada em segurança.

## Alternativas consideradas

- Mergear separados — um exige o outro (o agrupamento do Dependabot foi
  consertado por isso).
- `--legacy-peer-deps` — risco silencioso no rate limit.

## Consequências

Com a [Fase 0](2026-12-03-supabase-hibrido.md), Nest e Prisma saem do caminho de
produção (Hono + Drizzle), e a questão tende a desaparecer.

## Relacionadas

- [Stack](../arquitetura/stack.md)
