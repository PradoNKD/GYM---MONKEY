---
title: Registro de treino em duas fases
type: decisao
tags: [treino, produto]
status: vigente
date: 2026-08-25
created: 2026-12-03
updated: 2026-12-16
summary: Registro leve primeiro (Fase A — tipo, esforço, nota); séries, cargas e PRs (Fase B) só depois. O portão da Fase B mudou em 2026-09-16.
---

# Registro de treino em duas fases

## Contexto

O roadmap de 2026-08-25 previa, na v2.0, registrar o que se treinou. Em
2026-08-26 o dono trouxe referências de telas de treino com lista de exercícios.
Os usuários pediram "quero registrar os exercícios que fiz".

## Decisão

- **Fase A, leve:** tipo de treino, esforço 1–5 e nota, no check-out, tudo
  opcional — entregue em 2026-08-28.
- **Fase B, completa** (catálogo, séries, cargas, PRs): **só se a Fase A mostrar
  adesão real**. A evidência seria o conteúdo das notas.

## Por quê

"É barato descobrir isso em dois dias em vez de em três semanas"
(`backend/src/sessions/registro.ts`). E o check-out sustenta streak e meta:
pôr fricção ali arriscaria a métrica que funciona por uma que ainda não existia.

## Alternativas consideradas

Fazer o registro completo de uma vez — descartado pelo custo de construir sem
evidência de uso.

## Consequências

- A Fase A ficou fora da trava de correção e de qualquer contagem
  ([regra](../regras/registro-do-treino-fase-a.md)).
- **Atualização em 2026-09-16:** o portão "só com adesão" virou "você quer?" —
  ver [portão da Fase B](2026-09-16-portao-da-fase-b-vira-voce-quer.md). A Fase
  B foi entregue no mesmo dia.
- **Atualização em 2026-12-16:** o esforço de 1 a 5 deixa de ser perguntado
  (o app passa a calcular a intensidade) e a nota vira uma observação curta.
  Ver [Fase 1 revista](2026-12-16-fase-1-revista-sugestoes-e-esforco.md).

## Relacionadas

- [Séries e cargas — Fase B](../regras/series-e-cargas-fase-b.md)
- [Fase 1 revista — sugestões por grupo e esforço calculado](2026-12-16-fase-1-revista-sugestoes-e-esforco.md)
