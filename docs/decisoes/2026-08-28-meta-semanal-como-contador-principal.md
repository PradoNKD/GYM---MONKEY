---
title: Meta semanal como contador principal (v1.0)
type: decisao
tags: [streak, gamificacao, produto]
status: vigente
date: 2026-08-28
created: 2026-12-03
updated: 2026-12-03
summary: O número principal da home passa a ser a meta semanal com streak de semanas; a streak diária vira recorde histórico.
---

# Meta semanal como contador principal (v1.0)

## Contexto

A home mostrava a streak diária, que punia o descanso: para não perdê-la, a
pessoa precisava treinar todo dia. A especificação da v1.0 já estava escrita no
roadmap de 2026-08-25; entrou em produção em 2026-08-28 (`096d5b1`).

## Decisão

- **Meta semanal** de 3 a 6 dias (padrão 3), trocável só para a semana seguinte.
- **Streak de semanas** como número principal da home.
- **Streak diária exibida como recorde histórico**, nunca punitiva.
- **Modo recomeço** depois de 4 semanas sem treino, sem cobrança.

## Por quê

- O limiar de formação de hábito medido é **4+ sessões por semana durante
  6 semanas** (Kaushal & Rhodes, *J Behav Med* 2015); a semana comporta folga.
- Meta só na semana seguinte: impede baixar a meta no domingo para forjar
  sucesso.
- Recomeço sem culpa: quem volta depois de um mês fora não precisa de um zero com
  cara de cobrança.

## Alternativas consideradas

Manter a streak diária como principal — descartada por punir o descanso.

## Consequências

- O contador semanal precisava ser à prova de inflação — razão da v0.9 vir antes.
- Entraram junto o [congelamento e o reparo](2026-08-28-congelamento-e-reparo.md),
  revogados em 2026-12-03.
- Uma sessão de 240 min vale 1 dia como qualquer outra.

## Relacionadas

- [Meta semanal e streak de semanas](../regras/meta-semanal-e-streak.md)
- [Streak diária como recorde](../regras/streak-diaria-como-recorde.md)
- [Fechamento semanal preguiçoso](2026-08-28-fechamento-semanal-preguicoso.md)
