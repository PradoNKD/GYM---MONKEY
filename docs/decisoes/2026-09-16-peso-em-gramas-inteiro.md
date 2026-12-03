---
title: Peso em gramas, inteiro
type: decisao
tags: [treino, dados]
status: vigente
date: 2026-09-16
created: 2026-12-03
updated: 2026-12-03
summary: Carga guardada como inteiro em gramas, nunca float; null significa peso do corpo e fica fora do volume.
---

# Peso em gramas, inteiro

## Contexto

As séries da Fase B precisam guardar carga com casa decimal. Commit `3e774a5`.

## Decisão

- `ExerciseSet.weightG`: **inteiro em gramas**, teto de 1.000 kg.
- **`null` = peso do corpo**, não zero; série sem carga fica fora do volume.
- No front, o campo aceita vírgula (`42,5`) e é `type=text` com
  `inputMode=decimal`.

## Por quê

- Carga anda de 1,25 em 1,25 kg, então precisa de casa decimal; guardar 42.5 como
  float "devolveria 42.49999999 em algum lugar, provavelmente num recorde".
  Inteiro torna comparação e soma exatas, ao custo de uma função de formatação.
- `null` e não zero: barra fixa e agachamento livre precisam existir sem inventar
  um número — "inventar um peso seria pior" (comentário do schema). Por isso a
  série sem carga fica fora do volume em vez de entrar como um peso fictício.
- Vírgula: com `type=number` o teclado do iOS não oferece vírgula, e
  `parseFloat("42,5")` devolve 42 — a fração sumiria em silêncio.

## Alternativas consideradas

`Float`/`Decimal` em kg — descartado pelo erro de arredondamento.

## Consequências

- Conversões em `exercicios.ts` (backend) e `pesos.ts` (frontend), com teste
  específico para a vírgula.
- 1RM e volume da [Fase 1](../produto/fases.md) partem de inteiros exatos.

## Relacionadas

- [Séries e cargas — Fase B](../regras/series-e-cargas-fase-b.md)
- [Catálogo que se monta sozinho](2026-09-16-catalogo-de-exercicios-que-se-monta-sozinho.md)
