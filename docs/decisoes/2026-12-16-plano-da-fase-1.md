---
title: Plano da Fase 1 — treinos no estilo Hevy
type: decisao
tags: [produto, treino]
status: vigente
date: 2026-12-16
created: 2026-12-16
updated: 2026-12-16
summary: Fase 1 em cinco PRs, começando pelas séries (tipo, ✓ e coluna ANTERIOR); meta de repetições como número ou faixa; série sem ✓ é descartada com aviso ao finalizar.
---

# Plano da Fase 1 — treinos no estilo Hevy

## Contexto

Com o CI novo, a marca APEX e os problemas antigos fechados, a próxima etapa da
[reestruturação](2026-12-14-ordem-da-reestruturacao-apex.md) é a Fase 1
([fases](../produto/fases.md)). A base já existe na
[Fase B](../regras/series-e-cargas-fase-b.md): o treino registra séries com
carga em gramas, mostra a "última vez" e o gráfico de progressão. Faltam a
ficha, o fluxo de começar por ela e o que a [Fase 2](2026-12-14-apex-xp-niveis-e-ranking.md)
usa como matéria-prima do XP: tipo de série, série concluída e recorde por
exercício.

## Decisão

Fechado com o dono em 2026-12-16.

> **Revisto no mesmo dia:** a Fase 1 passou a seis PRs, com as sugestões de
> exercício por grupo como PR 2 e a intensidade calculada no resumo. Ver
> [Fase 1 revista](2026-12-16-fase-1-revista-sugestoes-e-esforco.md). A tabela
> abaixo é a versão original.

**Cinco PRs, nesta ordem**, cada um útil sozinho:

| # | Entrega | O que muda |
|---|---|---|
| 1 | **Séries com tipo, ✓ e coluna ANTERIOR** | Cada série ganha tipo (aquecimento, normal, drop, falha) e ✓ de concluída. A linha fica `SÉRIE · ANTERIOR · KG · REPS · ✓`, com o ANTERIOR vindo da última vez que o exercício foi feito. Aquecimento fica fora do volume e dos recordes. Já vale no treino livre de hoje. |
| 2 | **Rotinas (fichas)** | Nome, exercícios em ordem, séries com tipo, meta de repetições, carga opcional e descanso por exercício. Criar do zero ou salvar um treino feito como rotina. |
| 3 | **Começar pela rotina** | "Começar treino" oferece as rotinas ou o treino livre. As séries já vêm montadas, e o descanso automático dispara ao marcar ✓. |
| 4 | **Recordes por exercício** | Maior carga, 1RM estimado (Epley) e maior volume, com aviso durante o treino. |
| 5 | **Resumo ao finalizar** | Duração, séries, volume e recordes, com imagem para compartilhar (o comprovante pendente desde a v1.1). |

Regras escolhidas pelo dono:

- **Séries primeiro**: são a base das rotinas e do XP e já melhoram o treino de
  hoje.
- **Meta de repetições como número ou faixa**: a pessoa escreve `10` ou `8-12`,
  como no Hevy.
- **Série sem ✓ é descartada com aviso ao finalizar** ("3 séries não marcadas
  serão descartadas"). Só a série com ✓ conta para volume, recorde e XP.

Continuam como estão:

- o **treino livre**, sem rotina;
- o [catálogo que se monta sozinho](2026-09-16-catalogo-de-exercicios-que-se-monta-sozinho.md)
  (a revisão acrescenta uma lista base só de sugestões);
- a [restrição 4](../produto/restricoes-permanentes.md) (CREF): cada pessoa monta a
  própria ficha, e o supervisor nunca prescreve treino;
- carga em gramas inteiros, e `null` para o peso do corpo.

## Alternativas consideradas

- **Rotinas primeiro**: a ficha apareceria antes, mas o modelo de série mudaria
  logo depois dela, e a rotina teria de ser refeita.
- **Só número fixo de repetições**: mais simples, mas sem a faixa a pessoa não
  sabe quando subir a carga.
- **Guardar toda série preenchida como feita**: o ✓ viraria só um lembrete, e a
  série planejada que não foi feita inflaria volume, recorde e XP.

## Consequências

- O PR 1 muda a tabela `ExerciseSet` com migration aditiva: tipo, com `NORMAL`
  como padrão, e concluída, com `true` nas séries que já existem, porque toda
  série de hoje foi feita.
- Só série concluída e não de aquecimento entra em volume, progressão e
  recorde. O filtro da progressão muda junto.
- No iPhone o descanso não vibra nem avisa com a tela bloqueada. O cronômetro
  é da tela, e isso fica dito na própria tela.
- Cada PR passa pelo [revisor de PR](2026-12-14-revisor-de-pr-antes-do-merge.md)
  e segue a ordem de publicação (migration e função no `dev`, depois na
  produção com o OK do dono, e o front por último).

## Relacionadas

- [Fases do produto](../produto/fases.md)
- [Fase 1 revista — sugestões por grupo e esforço calculado](2026-12-16-fase-1-revista-sugestoes-e-esforco.md)
- [Séries e cargas — Fase B](../regras/series-e-cargas-fase-b.md)
- [APEX — marca, XP, níveis e ranking](2026-12-14-apex-xp-niveis-e-ranking.md)
- [Ordem da reestruturação para o APEX](2026-12-14-ordem-da-reestruturacao-apex.md)
