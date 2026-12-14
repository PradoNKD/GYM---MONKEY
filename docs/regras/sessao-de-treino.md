---
title: Sessão de treino
type: regra
tags: [regra, treino, backend]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Como um treino nasce, fecha e conta — toggle no servidor, status OPEN/COMPLETED/SHORT/AUTO_CLOSED, 20 min mínimos, 4 h de teto, 6 h de auto-encerramento, cooldown e 1 treino contável por dia no fuso da pessoa.
---

# Sessão de treino

## A regra

**Um botão só.** `POST /sessions/toggle` abre um treino se não há nenhum aberto
e fecha o que estiver aberto. O horário é **sempre do servidor** — a rota não
aceita horário do cliente. Os instantes ficam em UTC.

**Status** (`SessionStatus`):

| Status | Quando | Conta? |
|---|---|---|
| `OPEN` | treino em andamento | — |
| `COMPLETED` | fechado com 20 min ou mais | **sim** |
| `SHORT` | fechado com menos de 20 min; guarda a duração real | não |
| `AUTO_CLOSED` | ficou aberto mais de 6 h; o sistema fecha | não |

**Números** (`backend/src/sessions/regras.ts`):

| Regra | Valor | Efeito |
|---|---|---|
| `DURACAO_MIN_MIN` | 20 min | abaixo disso vira `SHORT` |
| `DURACAO_MAX_MIN` | 240 min | acima disso a duração é **truncada** em 240 e a sessão continua `COMPLETED` (protege quem esqueceu o check-out) |
| `AUTO_FECHAMENTO_MIN` | 360 min | sessão aberta há mais que isso vira `AUTO_CLOSED`, com fim = início + 6 h, `durationMin` 360 e `source` `SYSTEM` |
| `COOLDOWN_MIN` | 30 min | novo check-in só 30 min depois do último fim, **qualquer que seja o status** |

**Só `COMPLETED` é contável** (`ehContabil`). `SHORT` e `AUTO_CLOSED` ficam no
histórico, apagados e explicados, fora de meta, streak e conquistas.

**Uma sessão aberta por pessoa**, garantido pelo banco: índice único parcial
`WorkoutSession_um_aberto_por_usuario ... WHERE "status" = 'OPEN'` na migration
`20260826174921_add_workout_sessions_and_groups`. Não dá para furar nem com dois
cliques simultâneos.

**1 treino contável por dia.** Meta e streaks contam **dias distintos**
(`dayKey`) com sessão `COMPLETED`, não sessões. Os minutos somam todas as
sessões contáveis do dia.

**O dia é o da pessoa.** `dayKey` (`YYYY-MM-DD`) é calculado do `startedAt` no
fuso de `User.timezone` (padrão `America/Sao_Paulo`) com `Intl`, sem biblioteca.
A semana é a ISO (segunda a domingo) no mesmo fuso, identificada pela
segunda-feira.

**Sem exclusão.** A API de sessões não tem `DELETE`; corrigir é o caminho
([correção auditada](correcao-auditada.md)).

**Origem** (`SessionSource`): `APP` (botão), `BACKFILL` (convertida dos
`TimeEntry` antigos), `SYSTEM` (auto-encerramento), `CORRECTION` (corrigida).

Toda sessão devolvida pela API traz `contavel` e `corrigivel`, para a tela não
reimplementar a regra.

## Por quê

"Sem esta camada, toda gamificação premia quem toca no botão duas vezes." O
relato que confirmou o furo (2026-08-26): cinco sessões de 1 segundo no mesmo dia
davam **5 treinos e 0 min** no contador semanal, calculado no cliente sobre um
histórico que o próprio usuário editava e apagava. A v0.9 levou a regra para o
servidor ([WorkoutSession substitui TimeEntry](../decisoes/2026-08-25-workoutsession-substitui-timeentry.md)).

- **Duração mínima** mata o toque de 1 segundo; **cooldown** corta a rajada;
  **1 por dia** fecha o furo do contador semanal.
- **Teto truncado em vez de recusado:** quem esqueceu de finalizar treinou
  mesmo; perde os minutos excedentes, não o dia.
- **Fim do auto-encerramento fixo em início + 6 h**, e não "agora", para uma
  sessão esquecida por três dias não virar treino de 72 h.
- **`dayKey` gravado** para a regra de 1 por dia e as agregações virarem
  `group by`, em vez de recalcular fuso a cada leitura; e para quem treina às
  22 h em São Paulo não ter o treino contado no dia seguinte (UTC).
- **Semana pela segunda-feira**, não pelo número ISO: mesma semana, sem os casos
  de borda de W53 e de ano ISO diferente do civil.

## Casos de borda

- Treino que começa 23:30 e termina 00:30 conta no **dia do início**.
- `AUTO_CLOSED` aparece como "não finalizado", **sem horário de fim** — mostrar
  "18:00 - 00:00" sugeriria treino até meia-noite.
- O auto-encerramento é preguiçoso: acontece na próxima leitura ou toque
  (`fecharAbandonadas`), não num relógio.
- O PRÓXIMOS PASSOS descreve "conta a mais longa" quando há várias sessões
  válidas no dia; o código simplesmente conta o dia uma vez — o efeito é o mesmo.
- O comentário do schema diz que trocar o fuso é só para o supervisor, "na camada
  de serviço"; **não existe rota** que altere `timezone` hoje.
- Medido no backfill de produção (2026-08-26): contagens infladas caíram para
  quem tinha sessões de 0 min ou abaixo de 20 min; ninguém perdeu streak.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/regras.ts` | Constantes, `classificar`, `ehContabil`, `cooldownRestante` |
| `backend/src/sessions/tempo.ts` | `chaveDoDia`, `inicioDaSemana`, `semanaDe`, `minutosEntre` |
| `backend/src/sessions/sessions.service.ts` | `abrir`, `fechar`, `alternar`, `fecharAbandonadas`, `listar`, `paraResposta` |
| `backend/src/sessions/sessions.controller.ts` | `GET /sessions`, `POST /sessions/toggle` |
| `backend/prisma/schema.prisma` | `WorkoutSession`, `SessionStatus`, `SessionSource` |
| `backend/prisma/migrations/20260826174921_add_workout_sessions_and_groups/` | Índice único parcial de sessão aberta |
| `backend/src/sessions/backfill.ts` | Conversão dos `TimeEntry` em sessões |
| `frontend/src/HistoricoScreen.tsx` | Lista com sessões não contáveis explicadas |

## Relacionadas

- [Correção auditada](correcao-auditada.md)
- [Meta semanal e streak de semanas](meta-semanal-e-streak.md)
- [Streak diária como recorde](streak-diaria-como-recorde.md)
- [Modelo de dados](../arquitetura/modelo-de-dados.md)
