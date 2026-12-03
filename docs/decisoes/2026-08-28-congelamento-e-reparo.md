---
title: Congelamento e reparo da streak (v1.0)
type: decisao
tags: [streak, gamificacao, regra]
status: revogada
date: 2026-08-28
created: 2026-12-03
updated: 2026-12-03
summary: Tokens de congelamento e reparo protegiam a streak de semanas. Revogada em 2026-12-03 — semana não cumprida passa a zerar.
---

# Congelamento e reparo da streak (v1.0)

> **Revogada em 2026-12-03** por
> [fim do congelamento e do reparo](2026-12-03-fim-do-congelamento-e-reparo.md).
> Registrada aqui como histórico.

## Contexto

Junto com a [meta semanal](2026-08-28-meta-semanal-como-contador-principal.md),
a streak de semanas ganhou duas redes de proteção, para uma semana ruim não
apagar meses de sequência.

## Decisão

- **Congelamento:** semana não cumprida com token vira `CONGELADA` — não avança
  nem zera. Máximo 2 tokens; conta nova começa com 2; +1 a cada 4 semanas
  `CUMPRIDA` seguidas. Aplicação automática e silenciosa.
- **Reparo:** depois de uma `PERDIDA`, fazer `meta + 1` na semana seguinte
  devolve a streak anterior + 1. Um por trimestre.
- Na implementação: o token **não é gasto com streak 0**.

## Por quê

- Parâmetros de congelamento "seguem o que o Duolingo mediu em teste A/B"
  (especificação da v1.0).
- Reparo custa um treino a mais "porque reparar tem de custar algo, senão perder
  a semana não tem consequência"; um por trimestre "para não virar rotina".
- Não gastar token com streak 0: queimar o recurso em silêncio de quem está
  voltando — justo quem mais vai precisar dele.

## Alternativas consideradas

A fonte não registra alternativas.

## Consequências

- Gerou as dicas `?` (o dono: "eu sei o que o floco de neve faz porque
  desenvolvi, outras pessoas não vão saber") e o marco `REPAROU`.
- O texto das dicas repetia `TOKENS_MAX` e `SEMANAS_POR_TOKEN` à mão — risco de
  desvio registrado.
- Revogada: semanas antigas `CONGELADA` e com reparo ficam no histórico como
  estão; as colunas permanecem, sem novas escritas.

## Relacionadas

- [Meta semanal e streak de semanas](../regras/meta-semanal-e-streak.md)
