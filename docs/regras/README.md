---
title: Regras de negócio
type: mapa
tags: [regra]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Mapa das regras de negócio como estão no código hoje — o que conta como treino, como a streak anda, o que vira conquista.
---

# Regras de negócio

Uma nota por regra, **como está no código hoje**, com o porquê e a tabela
"Onde mora no código". Quando o código mudar, a nota muda no mesmo commit.

## Treino

- [Sessão de treino](sessao-de-treino.md) — toggle no servidor, status, 20 min,
  4 h, 6 h, cooldown, 1 treino contável por dia, `dayKey` no fuso da pessoa
- [Correção auditada](correcao-auditada.md) — motivo, trilha somente-append,
  início travado, uma por sessão, teto de +1 h, reversão
- [Registro do treino — Fase A](registro-do-treino-fase-a.md) — tipos, esforço e
  nota, fora de qualquer contagem
- [Séries e cargas — Fase B](series-e-cargas-fase-b.md) — catálogo que se monta
  sozinho, gramas, peso do corpo, última vez, progressão

## Hábito e gamificação

- [Meta semanal e streak de semanas](meta-semanal-e-streak.md) — bateu sobe,
  não bateu zera; modo recomeço; congelamento e reparo no histórico
- [Streak diária como recorde](streak-diaria-como-recorde.md) — exibida com o
  recorde, nunca como cobrança
- [Conquistas](conquistas.md) — 16 marcos, 3 recordes, fresh start, `seenAt`
- [Mapa do ano](mapa-do-ano.md) — começa no primeiro treino, ausência neutra

## Acesso e rede

- [Autenticação e aprovação](autenticacao-e-aprovacao.md) — conta inativa até o
  supervisor liberar, JWT de 30 dias, rate limit, senha, 401
- [Cold start e falha de rede no front](cold-start-e-falha-de-rede.md) — janela
  de 90 s, escrita que se verifica

## Relacionadas

- [Modelo de dados](../arquitetura/modelo-de-dados.md)
- [Rotas da API](../arquitetura/rotas-da-api.md)
- [Decisões](../decisoes/README.md)
