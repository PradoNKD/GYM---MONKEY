---
title: Streak diária como recorde
type: regra
tags: [regra, streak, backend]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: A sequência de dias seguidos continua calculada, mas é exibida com o recorde histórico e nunca como cobrança; o contador principal é a semana.
---

# Streak diária como recorde

## A regra

- **Streak diária atual:** dias seguidos com treino contável (`COMPLETED`),
  contados para trás a partir de **hoje** — ou de **ontem**, se ainda não houve
  treino hoje (a sequência pode estar viva desde ontem).
- **Recorde diário:** a maior corrida de dias seguidos já feita.
- As duas vêm em `GET /sessions`: `resumo.streak` (atual, mantido para não
  quebrar quem já consumia) e `resumo.recordeDiario`.
- Desde a v1.0 o número principal da home é a
  [streak de semanas](meta-semanal-e-streak.md); a diária é exibida como
  **recorde histórico, nunca punitiva**.
- O recorde de dias também é um dos [recordes das conquistas](conquistas.md)
  (`RECORDE_DIAS`).

## Por quê

- A streak diária original (calculada no cliente, `calculos.ts`) contava qualquer
  registro, inclusive um check-in solto de 40 segundos, e não tinha dia de folga:
  **punia o descanso** (diagnóstico da v0.9).
- Exibir o recorde comemora o que a pessoa já fez; exibir só o atual mostra, todo
  dia de folga, um número caindo (comentário em `SessionsService.streaks`).
- Só sessões contáveis alimentam a sequência, então treino de 1 segundo não
  conta mais.

## Casos de borda

- Calculada no fuso da pessoa, sobre o `dayKey`.
- Recorde: cada dia sem o anterior inicia uma corrida, percorrida para frente —
  cada dia é visitado uma vez.
- Não foi afetada pelo fim do congelamento: ela nunca teve congelamento.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/sessions.service.ts` | `streaks` (atual e recorde), `resumo` |
| `backend/src/sessions/conquistas.ts` | `estatisticasDosDias` → `melhorStreakDias` |
| `frontend/src/MetaSemana.tsx` | Exibição junto da meta |

## Relacionadas

- [Meta semanal e streak de semanas](meta-semanal-e-streak.md)
- [Meta semanal como contador principal](../decisoes/2026-08-28-meta-semanal-como-contador-principal.md)
