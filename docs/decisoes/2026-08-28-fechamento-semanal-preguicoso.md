---
title: Fechamento semanal preguiçoso, sem job
type: decisao
tags: [arquitetura, backend, streak]
status: vigente
date: 2026-08-28
created: 2026-12-03
updated: 2026-12-03
summary: A semana fecha na primeira leitura depois que acabou, de forma idempotente, em vez de um job na segunda 00:05. O mesmo padrão vale para conquistas e auto-encerramento.
---

# Fechamento semanal preguiçoso, sem job

## Contexto

A especificação da v1.0 pedia "job de fechamento na segunda 00:05, idempotente
por (user_id, iso_week)".

## Decisão

Não existe job. A semana fecha **na primeira leitura depois que acabou**
(`SemanasService.fecharPendentes`), com linhas únicas por `(usuário, semana)`.
Quem ficou um mês fora tem todas as semanas fechadas em ordem quando volta.
Reconstrói até 53 semanas. "Abrir o app *é* o job."

## Por quê

No plano free do Render o backend dorme após 15 min sem uso — 00:05 de segunda é
justamente quando ele com certeza está dormindo, então um cron in-process nunca
dispararia. Um agendador externo resolveria "ao custo de mais um segredo e mais
uma peça que cai calada".

## Alternativas consideradas

- Cron in-process — não dispararia com o servidor dormindo.
- Agendador externo — mais um segredo, mais uma peça que falha em silêncio (o
  que de fato aconteceu depois com o [ping do Actions](2026-09-16-ping-do-github-actions-removido.md)).

## Consequências

- Leituras escrevem: `GET /sessions` fecha semanas, sessões abandonadas e avalia
  [conquistas](../regras/conquistas.md) pelo mesmo padrão.
- Por isso a [Fase 0](2026-12-03-supabase-hibrido.md) não pode trocar as rotas
  por leitura direta com RLS; elas vão para uma Edge Function.
- Também decidido na implementação: a semana é identificada pela
  **segunda-feira**, não pelo número ISO (sem W53 nem ano ISO ≠ ano civil).

## Relacionadas

- [Meta semanal e streak de semanas](../regras/meta-semanal-e-streak.md)
- [Rotas da API](../arquitetura/rotas-da-api.md)
