---
title: Portão da Fase B vira "você quer?"
type: decisao
tags: [treino, produto]
status: vigente
date: 2026-09-16
created: 2026-12-03
updated: 2026-12-03
summary: A Fase B do registro deixa de depender de adesão medida à Fase A e passa a depender só da vontade de quem usa.
---

# Portão da Fase B vira "você quer?"

## Contexto

A decisão de [registro em duas fases](2026-08-25-registro-de-treino-em-duas-fases.md)
condicionava a Fase B (catálogo, séries, cargas) a a Fase A mostrar adesão real,
medida pelas notas preenchidas.

## Decisão

Com o app declarado [pessoal](2026-09-16-app-pessoal-nao-produto.md), o portão
vira **"você quer?"**. A Fase B subiu de prioridade e foi entregue no mesmo dia
(`3e774a5`, `6d37c96`).

## Por quê

O portão antigo "existia para justificar investimento diante de uma base de
usuários; sendo para quem usa, o portão vira 'você quer?'" (PRÓXIMOS PASSOS e
commit `1f7be78`).

## Alternativas consideradas

Manter o portão de adesão — perdeu o sentido sem base de usuários a convencer.

## Consequências

- A métrica de adesão da Fase A (`temRegistro`) não precisou ser consultada para
  liberar a Fase B.
- A [Fase 1](../produto/fases.md) (rotinas estilo Hevy) é construída sobre a
  Fase B.

## Relacionadas

- [Séries e cargas — Fase B](../regras/series-e-cargas-fase-b.md)
- [Registro do treino — Fase A](../regras/registro-do-treino-fase-a.md)
