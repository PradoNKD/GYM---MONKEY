---
title: Gamificação solo e sem foto
type: decisao
tags: [gamificacao, produto, lgpd]
status: vigente
date: 2026-12-03
created: 2026-12-03
updated: 2026-12-03
summary: A gamificação inspirada no GymRats entra só no que funciona sem grupo; ranking, feed, chat e check-in com foto ficam de fora.
---

# Gamificação solo e sem foto

## Contexto

A gamificação do GymRats é social: desafios com ranking, times, feed e check-in
com foto ([pesquisa](../pesquisas/gymrats-engenharia-reversa.md)). O app foi
declarado pessoal em 2026-09-16, com a v1.3 (social) cancelada, e a restrição 3
do produto proíbe foto (LGPD).

## Decisão

- **Solo**: pontos por treino no estilo *Hustle Points*, desafios com data
  marcada, recap mensal e anual. Detalhamento na Fase 2.
- **Sem ranking, feed, chat ou grupo** — a v1.3 segue cancelada.
- **Sem foto.** O card compartilhável é o resumo do treino (séries, volume, PRs).

## Alternativas consideradas

- Reabrir grupo pequeno de convidados com ranking — descartado agora.
- Foto opcional no Supabase Storage — descartado: exigiria rever LGPD,
  retenção e exclusão de conta.

## Consequências

O suporte ao hábito continua vindo de streak, meta, conquistas e, agora, pontos
e desafios pessoais.

## Relacionadas

- [Fases do produto](../produto/fases.md)
- [Fim do congelamento e do reparo](2026-12-03-fim-do-congelamento-e-reparo.md)
