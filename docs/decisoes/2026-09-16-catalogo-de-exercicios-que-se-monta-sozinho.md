---
title: Catálogo de exercícios que se monta sozinho
type: decisao
tags: [treino, dados]
status: vigente
date: 2026-09-16
created: 2026-12-03
updated: 2026-12-16
summary: Sem lista curada — o nome digitado vira exercício da pessoa e sugestão para sempre, com slug normalizado e unicidade garantida pelo banco.
---

# Catálogo de exercícios que se monta sozinho

## Contexto

A Fase B precisava de exercícios para pendurar séries e cargas. Commit
`3e774a5`: "a decisão que molda tudo".

## Decisão

- Não existe lista curada de exercícios, nem no banco nem no código.
- A pessoa digita o nome; ele vira uma linha em `Exercise` (por pessoa) e passa a
  ser sugestão no autocompletar, os mais usados primeiro.
- `slug` = nome sem acento, minúsculo, espaço colapsado; único por
  `(userId, slug)` **no banco**.

## Por quê

- Lista fixa teria o problema de "meu exercício não está aqui".
- Texto livre solto fragmentaria o dado: "supino reto", "Supino Reto" e
  "supino  reto" virariam três linhas no gráfico.
- Escolher do próprio histórico dá liberdade na primeira vez e consistência da
  segunda em diante.
- Acento sai do slug porque ninguém digita "tríceps" com acento na academia, com
  a mão suada.
- Unicidade no banco, não "na boa vontade de quem escreve a query"; corridas
  resolvem no `P2002`.
- Por pessoa: o catálogo de um não polui o do outro.

## Alternativas consideradas

Lista curada; texto livre sem normalização — ambos descartados pelos motivos
acima.

## Consequências

- `normalizar` é a peça mais importante do módulo puro (`exercicios.ts`).
- Variações reais de nome ("supino reto" × "supino com barra") continuam sendo
  exercícios diferentes — a normalização só une grafias.
- As rotinas da [Fase 1](../produto/fases.md) partem deste catálogo.
- **Atualização em 2026-12-16:** entra uma lista base de exercícios por grupo
  muscular, **só como sugestão**. Escolher um nome dela cria o exercício da
  pessoa como hoje, e digitar continua livre. Ver
  [Fase 1 revista](2026-12-16-fase-1-revista-sugestoes-e-esforco.md).

## Relacionadas

- [Séries e cargas — Fase B](../regras/series-e-cargas-fase-b.md)
- [Peso em gramas inteiro](2026-09-16-peso-em-gramas-inteiro.md)
- [Fase 1 revista — sugestões por grupo e esforço calculado](2026-12-16-fase-1-revista-sugestoes-e-esforco.md)
