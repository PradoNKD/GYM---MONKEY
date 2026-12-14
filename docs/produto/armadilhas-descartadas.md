---
title: Armadilhas descartadas
type: nota
tags: [produto]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Funcionalidades deixadas de fora de propósito (IA que prescreve, wearables, ranking global, gamificação paga...) e o motivo de cada uma.
---

# Armadilhas descartadas

Ideias comuns em apps de academia que ficaram de fora **de propósito**, com o
motivo registrado. Fonte: seção *Armadilhas descartadas de propósito* do
[PRÓXIMOS PASSOS](../PROXIMOS-PASSOS.md).

| Ideia | Por que não |
|---|---|
| IA que monta treino | O modelo de dados (na época, dois timestamps) não contém informação para prescrever nada; e prescrever esbarra na [restrição 4](restricoes-permanentes.md) (CREF) |
| Integração com wearables | HealthKit exige app nativo, e o Gym Monkey é PWA |
| Biblioteca de vídeos e aulas | O Nike Training Club é inteiramente grátis |
| Ranking global entre estranhos | Comparação de posição desmotiva a maioria; contraria a [restrição 1](restricoes-permanentes.md) |
| Gamificação paga | Foi o ponto mais atacado do Garmin Connect+ |
| Liga com rebaixamento | Inviável em grupo de ~20 pessoas que se conhecem |
| Financeiro e integração com catraca | Core dos ERPs de academia; guerra perdida |
| Avaliação física e bioimpedância | Dado sensível ([restrição 3](restricoes-permanentes.md), LGPD) |

## Outros descartes com nota própria

- [Offline-first com fila de sync](../decisoes/2026-09-03-offline-first-descartado.md)
  — descartado em 2026-09-03; **não reofertar sem o dono trazer o assunto**.
- [Plugin de skills de terceiro](../decisoes/2026-09-02-plugin-de-skills-descartado.md)
  — não adotar; não voltar a propor sem pedido novo.
- Tudo o que caiu com a v1.2 e a v1.3 (placar, pontos STEP UP, duelo, painel
  "quem sumiu", export para RH) — ver
  [app pessoal, não produto](../decisoes/2026-09-16-app-pessoal-nao-produto.md).
- Ranking, feed, chat, times e check-in com foto do GymRats — ver
  [gamificação solo e sem foto](../decisoes/2026-12-03-gamificacao-solo-sem-foto.md).

## Uma ressalva registrada: "daily challenge"

Uma das referências visuais trazidas em 2026-08-26 tinha desafio diário. Ele
briga com o modelo escolhido: desafio diário empurra streak diária, e a v1.0
moveu o contador principal para a semana justamente para não punir o descanso.
Se entrar algum dia, tem de ser **semanal** ou cosmético, sem alimentar streak
nem pontos. Os desafios da [Fase 2](fases.md) são "com data marcada"
(ex.: "dezembro: 16 dias ativos"), não diários.

## Relacionadas

- [Restrições permanentes](restricoes-permanentes.md)
- [Visão](visao.md)
