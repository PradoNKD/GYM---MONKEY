---
title: Fim do congelamento e do reparo
type: decisao
tags: [gamificacao, streak, regra]
status: vigente
date: 2026-12-03
created: 2026-12-03
updated: 2026-12-03
summary: Semana sem a meta zera a streak de semanas; tokens de congelamento e reparo saem. O histórico antigo fica como está.
---

# Fim do congelamento e do reparo

## Contexto

Desde a v1.0 (2026-08-28) a streak de semanas tinha duas redes de proteção:
**tokens de congelamento** (semana perdida não zerava se houvesse token; ganho
de +1 a cada 4 semanas cumpridas, máximo 2) e **reparo** (depois de uma semana
perdida, fazer `meta + 1` na seguinte devolvia a streak; um por trimestre). O
dono do produto gostou da mecânica, mas não a quer mais.

## Decisão

- Bateu a meta da semana: a streak sobe. Não bateu: **zera**.
- Congelamento e reparo saem do backend, do front e das dicas.
- Semanas antigas marcadas `CONGELADA` ou com reparo **ficam no histórico como
  estão**; a regra nova vale da primeira semana fechada depois do deploy.
- `CONGELADA` continua no enum e as colunas antigas (`tokensDepois`,
  `streakSalva`, `ultimoReparoEm`, `reparo`, `congelamentoUsado`,
  `cumpridasSeguidas`) continuam na tabela, só deixam de ser escritas.
- Ficam: streak de semanas, meta semanal (3 a 6, troca só na semana seguinte),
  streak diária como recorde, marcos, mapa do ano, modo recomeço.

## Alternativas consideradas

- Manter o reparo sem congelamento — descartado: regra mais simples, e uma a
  menos para portar no Supabase.
- Recalcular o histórico com a regra nova — descartado: mudaria streaks
  passadas sem motivo.

## Consequências

- A streak fica mais "dura": uma semana fraca zera.
- Sai antes da migração, então o Supabase recebe uma máquina de estados menor.

## Relacionadas

- [Supabase híbrido](2026-12-03-supabase-hibrido.md)
- [Fases do produto](../produto/fases.md)
