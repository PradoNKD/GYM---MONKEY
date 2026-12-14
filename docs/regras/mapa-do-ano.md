---
title: Mapa do ano
type: regra
tags: [regra, gamificacao, frontend, backend]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Grade de dias treinados estilo heatmap do GitHub, que começa na semana do primeiro treino, vai até hoje, tem teto de 52 semanas e nunca pinta ausência como alerta.
---

# Mapa do ano

## A regra

`GET /sessions/mapa` devolve a janela e **só os dias com treino contável**
(`COMPLETED`), com quantidade de treinos e minutos por dia, mais os totais.

- A janela **começa na semana do primeiro treino** da pessoa (sempre numa
  segunda, para as colunas fecharem), não em 1º de janeiro.
- Quem nunca treinou vê **só a semana corrente**.
- **Teto de 52 semanas** (`MAX_SEMANAS_MAPA`).
- **`fim` é hoje**, não o domingo da semana corrente: dia que ainda não aconteceu
  aparece em branco, não como "dia sem treino".
- **Três níveis de intensidade**: sem treino / 1 treino / 2 ou mais.
- **Ausência é fundo neutro, nunca alerta** — nada de vermelho em dia sem treino.
- Só leitura, sem migration.

## Por quê

A decisão que importa não é técnica: **um ano inteiro de quadradinhos vazios,
para quem começou faz um mês, lê como fracasso** — e o produto tem regra
explícita contra qualquer coisa que envergonhe
([restrição 1](../produto/restricoes-permanentes.md)).

- Teto de 52 semanas: acima disso a grade fica ilegível no celular.
- Três níveis: um degradê fino sugeriria uma quantidade que o dado não tem —
  quase todo dia treinado tem exatamente um treino.
- Só dias com treino na resposta: payload curto mesmo com um ano de janela.
- Rota própria: a home carrega o mapa uma vez, não a cada página do histórico.

## Casos de borda

- Há teste garantindo que dia sem treino não recebe cor de alerta.
- O dia é o `dayKey` (fuso da pessoa).

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/mapa.ts` | `janelaDoMapa` (pura) |
| `backend/src/sessions/sessions.service.ts` | `mapa` (consulta agrupada por `dayKey`) |
| `frontend/src/mapa.ts` | Monta as colunas (puro) |
| `frontend/src/MapaDoAno.tsx` | A grade; fica na aba Histórico |

## Relacionadas

- [Conquistas](conquistas.md)
- [Sessão de treino](sessao-de-treino.md)
