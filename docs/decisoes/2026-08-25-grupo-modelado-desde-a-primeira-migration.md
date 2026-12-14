---
title: Grupo modelado desde a primeira migration
type: decisao
tags: [dados, backend]
status: vigente
date: 2026-08-25
created: 2026-12-03
updated: 2026-12-03
summary: Group e Membership entram já na migration da v0.9, com um grupo só, para não migrar dados em produção depois.
---

# Grupo modelado desde a primeira migration

## Contexto

O roadmap previa social e multi-grupo na v1.3, mas havia um grupo só.

## Decisão

Modelar `Group` + `Membership` na primeira migration da v0.9. A própria
migration cria o grupo `gym-monkey` e vincula todos os usuários; todo usuário
novo nasce vinculado. `WorkoutSession.groupId` é desnormalizado.

## Por quê

"Evita migration dolorosa depois, com dados em produção" (tabela de decisões do
PRÓXIMOS PASSOS); "criar as tabelas e vincular todo mundo depois, com dados em
produção, sairia caro" (comentário do schema).

## Alternativas consideradas

Adiar a modelagem até a v1.3 — descartado pelo custo de migrar com dados.

## Consequências

- Com a v1.3 [cancelada](2026-09-16-app-pessoal-nao-produto.md), grupo e vínculo
  ficam dormentes: existem, mas nada os consulta para placar.
- Na Fase 0 precisam ser portados para o Supabase mesmo sem uso.

## Relacionadas

- [Modelo de dados](../arquitetura/modelo-de-dados.md)
