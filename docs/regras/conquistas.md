---
title: Conquistas
type: regra
tags: [regra, gamificacao, backend]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: 16 marcos em escada, 3 recordes que só comemoram ao serem superados, fresh start no dia 1º, avaliação preguiçosa na leitura e seenAt para festejar uma vez só.
---

# Conquistas

## A regra

Marcos e recordes são **um sistema só**, na tabela `Achievement`: marco é fixo
(bateu, bateu para sempre); recorde tem valor que melhora. O **catálogo vive no
código** (`conquistas.ts`), não no banco.

### 16 marcos (`MARCOS`)

| Código | Nome | Alvo |
|---|---|---|
| `PRIMEIRO_TREINO` | Primeiro treino | 1 dia treinado |
| `PRIMEIRA_SEMANA` | Primeira semana cheia | 1 semana `CUMPRIDA` |
| `PRIMEIRO_MES` | Primeiro mês | 4 semanas `CUMPRIDA` (não precisam ser seguidas) |
| `DIAS_10` / `DIAS_25` / `DIAS_50` / `DIAS_100` / `DIAS_200` | N dias de treino | dias distintos na vida |
| `SEMANAS_4` / `SEMANAS_6` / `SEMANAS_12` / `SEMANAS_26` / `SEMANAS_52` | N semanas seguidas | melhor streak de semanas (`SEMANAS_6` = "Hábito formado") |
| `HORAS_24` | Um dia inteiro treinando | 1.440 min somados |
| `REPAROU` | De volta ao trilho | usou o reparo com sucesso — **legado**, ver casos de borda |
| `RECOMECOU` | Recomeço | voltou depois de mais de 4 semanas vazias |

### 3 recordes (`RECORDES`)

`RECORDE_SEMANAS` (mais semanas seguidas), `RECORDE_DIAS` (mais dias seguidos) e
`RECORDE_SEMANA_CHEIA` (mais dias numa mesma semana — conta a semana corrente).

### Como é avaliado

- **Preguiçoso, na leitura**: `ConquistasService.avaliar` roda dentro do resumo
  de `GET /sessions` (a festa aparece no mesmo instante do check-out) e em
  `GET /sessions/conquistas`. Linha única por `(userId, code)`: repetir não
  duplica nem re-comemora.
- **`seenAt`**: nulo = festa pendente. `POST /sessions/conquistas/vistas` marca
  tudo como visto.
- **A primeira marca de um recorde não vira festa**: só comemora a partir do
  valor **2** (`RECORDE_MINIMO_PARA_FESTA`); abaixo disso é gravada já com
  `seenAt`. Depois, só a **superação** comemora (valor maior que o gravado zera o
  `seenAt`).
- **Próximo marco**: o primeiro não conquistado, com progresso limitado ao alvo
  (barra nunca passa de 100 %); nulo quando todos foram pegos.
- **Fresh start**: no dia **1º do mês** (`MES`) e **1º de janeiro** (`ANO`), no
  fuso da pessoa, o resumo traz `freshStart` e a tela mostra o convite
  (`ConviteDeRecomeco`). O texto nunca menciona o que ficou para trás.

## Por quê

- **Premiar quem volta** (`REPAROU`, `RECOMECOU`): um catálogo que só premia a
  sequência perfeita diz a quem falhou que não há mais nada a ganhar — que é
  exatamente quando a pessoa desiste. Voltar depois de um mês fora é o
  comportamento mais difícil e o que o produto mais quer.
- **Escada:** sempre há um próximo degrau visível, e nenhum exige nunca ter
  falhado.
- **Catálogo no código:** são regras; regra em tabela vira regra que ninguém
  revisa.
- **Primeira marca sem festa:** comemorar "1 dia seguido" no primeiro treino
  seria barulho em cima de `PRIMEIRO_TREINO`. Também evitou festa retroativa de
  recorde para quem já tinha histórico no deploy de 2026-08-31.
- **`seenAt`:** sem ele a tela comemoraria o mesmo marco em toda visita. Se o
  `POST .../vistas` falhar, a festa reaparece — comemorar duas vezes incomoda
  menos que nunca comemorar.
- **Fresh start:** Dai, Milkman & Riis, *Management Science* 2014 — marcos
  temporais separam a pessoa de quem ela era antes. A segunda-feira já ganha isso
  porque a semana reinicia.
- `SEMANAS_6`: limiar de formação de hábito (Kaushal & Rhodes, 2015).

Restrições testadas em cada linha de `conquistas.ts`: nada compara com outra
pessoa; nada pune; zero dado corporal ou clínico (nem carga); o que falta aparece
como progresso, nunca como dívida.

## Casos de borda

- **Primeira visita após o deploy da v1.0:** quem já treinava recebeu vários
  marcos numa festa só — correto, a alternativa seria fingir que a história
  anterior não existiu.
- **`REPAROU` é legado desde 2026-12-03** (`legado: true` em `MARCOS`): é deduzido de semanas com `reparo = true`, então com o
  [fim do reparo](../decisoes/2026-12-03-fim-do-congelamento-e-reparo.md) só pode
  vir de histórico anterior. Quem já o conquistou continua vendo; ninguém mais o
  recebe como "próximo marco", nem o vê na lista sem tê-lo. Na prática, os marcos
  alcançáveis por quem começa hoje são 15.
- `RECOMECOU` exige ter **voltado**: um sumiço que ainda dura não conta.
- Corrida de duas leituras conquistando a mesma coisa: a unicidade (`P2002`)
  decide, a perdedora não faz nada.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/conquistas.ts` | Catálogo, `estatisticasDosDias`, `marcosAlcancados`, `recordesAtuais`, `proximoMarco`, `freshStart` (puro) |
| `backend/src/sessions/conquistas.service.ts` | `avaliar`, `criar`, `marcarVistas`, `listar` |
| `backend/src/sessions/sessions.controller.ts` | `GET /sessions/conquistas`, `POST /sessions/conquistas/vistas` |
| `backend/prisma/schema.prisma` | `Achievement`, `AchievementKind` |
| `frontend/src/Conquistas.tsx` | Festa, resumo e catálogo na tela |

## Relacionadas

- [Meta semanal e streak de semanas](meta-semanal-e-streak.md)
- [Streak diária como recorde](streak-diaria-como-recorde.md)
- [Restrições permanentes](../produto/restricoes-permanentes.md)
- [Fases](../produto/fases.md) — a Fase 1 reaproveita `Achievement` para PRs por exercício
