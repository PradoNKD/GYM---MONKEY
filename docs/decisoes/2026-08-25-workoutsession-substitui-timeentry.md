---
title: WorkoutSession substitui TimeEntry (v0.9)
type: decisao
tags: [dados, treino, backend, regra]
status: vigente
date: 2026-08-25
created: 2026-12-03
updated: 2026-12-03
summary: O treino vira uma entidade de sessão com regras de integridade, horário e cálculos no servidor e auditoria; TimeEntry fica só como histórico de leitura.
---

# WorkoutSession substitui TimeEntry (v0.9)

## Contexto

Diagnóstico registrado no roadmap de 2026-08-25 (`5305148`):

1. **Não existia "sessão de treino".** O serviço inferia o próximo tipo pelo
   último registro: esquecer o check-out fazia o botão abrir "Finalizar treino"
   no dia seguinte e parear um treino de 18 h. Sem sessão, não havia onde
   pendurar séries e cargas.
2. **Histórico editável e apagável sem rastro** — dava para fabricar 30 dias de
   streak em dois minutos.
3. **Supervisor não via frequência.**
4. **Streak diária punia o descanso** e contava check-in de 40 segundos.
5. **Inteligência toda no cliente**, sem fuso e sem paginação (`calculos.ts`);
   no iOS o cache do PWA expira após ~7 dias sem uso.

## Decisão

**Fundação técnica primeiro**, antes de UI, engajamento e painel:

- entidade `WorkoutSession` com `status`, `source` e `dayKey`;
- timestamps **só do servidor**; a única porta para horário do cliente é a
  correção, auditada em `SessionCorrection`;
- regras de integridade (20 min, 4 h, 6 h, cooldown, 1 por dia) e streak/resumo
  calculados no servidor, no fuso do usuário;
- **sem `DELETE`**; `GET /sessions` paginado por cursor;
- backfill dos `TimeEntry` (`npm run backfill-sessoes`), que ficam como
  auditoria.

Entregue em 2026-08-26/27 (cutover da tela em `9b419fe`).

## Por quê

"Sem esta camada, toda gamificação premia quem toca no botão duas vezes." A
v1.0 ia promover o contador semanal a número principal — justamente a métrica
que inflava 1:1 com sessões de 1 segundo.

## Alternativas consideradas

A fonte não registra outra modelagem; a alternativa implícita era construir UI e
gamificação sobre os `TimeEntry`, o que a ordem "fundação primeiro" descartou.

## Consequências

- Os números caíram para quem tinha inflado (sessões de 0 min ou abaixo de
  20 min); ninguém perdeu streak. O backfill em produção criou 11 sessões a
  partir de 19 `TimeEntry`.
- O botão "excluir registro" saiu da tela.
- Cursor em vez de offset porque a lista cresce pelo topo.

## Relacionadas

- [Sessão de treino](../regras/sessao-de-treino.md)
- [Travas da correção](2026-08-27-travas-da-correcao.md)
- [`/time-entries` somente leitura](2026-08-27-time-entries-somente-leitura.md)
- [Grupo modelado desde a primeira migration](2026-08-25-grupo-modelado-desde-a-primeira-migration.md)
