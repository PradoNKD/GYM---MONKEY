---
title: /time-entries somente leitura
type: decisao
tags: [backend, dados, auth]
status: vigente
date: 2026-08-27
created: 2026-12-03
updated: 2026-12-03
summary: As rotas de escrita do modelo antigo de ponto foram removidas; só o GET continua, como auditoria e direito de acesso aos próprios dados.
---

# /time-entries somente leitura

## Contexto

O cutover da v0.9 tirou `/time-entries` da tela, não da API. Na auditoria de
2026-08-27, com um token comum: `POST /time-entries/toggle` → 201;
`PATCH /time-entries/<id>` aceitou timestamp de 2020 vindo do cliente, sem motivo
e sem auditoria; `DELETE` → 204, sem rastro.

## Decisão

Remover `POST /toggle`, `PATCH /:id` e `DELETE /:id` — 404 para qualquer um,
inclusive supervisor. O `GET` continua. Trava de regressão no teste unitário: o
`TimeEntriesService` só pode expor `findAllForUser`. Commit `8015b33`.

## Por quê

Não afetava os números (sessões são outra tabela), mas destruía a trilha de
`TimeEntry` que o backfill preservou de propósito, e era a única porta que ainda
aceitava horário do cliente sem motivo — exatamente a superfície que a v0.9
existiu para eliminar. O `GET` fica porque a pessoa tem direito de ver os
próprios dados e o histórico antigo é auditoria.

## Alternativas consideradas

Restringir por permissão — descartado: "não é permissão, a rota não existe".

## Consequências

- Corrigir treino é só `PATCH /sessions/:id`.
- O `backend/README.md` ainda documenta o `POST /time-entries/toggle`
  (desatualizado).

## Relacionadas

- [Rotas da API](../arquitetura/rotas-da-api.md)
