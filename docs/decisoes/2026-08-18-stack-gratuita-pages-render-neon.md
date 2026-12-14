---
title: Stack gratuita — GitHub Pages, Render e Neon
type: decisao
tags: [infra, deploy]
status: substituida
date: 2026-08-18
substituida_por: "[Supabase híbrido](2026-12-03-supabase-hibrido.md)"
created: 2026-12-03
updated: 2026-12-03
summary: Frontend no GitHub Pages, API no Render free e banco no Neon, tudo gratuito, aceitando o cold start. Substituída pelo Supabase em 2026-12-03.
---

# Stack gratuita — GitHub Pages, Render e Neon

## Contexto

Em 2026-08-18 o app precisava ir para o ar. O HANDOFF daquele dia já registra a
escolha; o preparo (`d9fac0b`) e o "deploy concluído" (`42b1a0c`) são de
2026-08-24.

## Decisão

- **GitHub Pages** para o frontend (subcaminho `/GYM---MONKEY/`).
- **Render**, plano free, para a API, criado por Blueprint (`render.yaml`).
- **Neon** para o Postgres.

## Por quê

- **Tudo gratuito.** Railway foi descartado **por ser pago**.
- **Neon e não o Postgres do Render:** o Postgres free do Render é apagado em
  30 dias (comentário do `render.yaml`).
- **Trade-off aceito:** o Render free dorme após ~15 min, e o primeiro acesso
  leva o cold start. "Foi aceito para a fase de validação, mas briga diretamente
  com engajamento — o app que se quer abrir na porta da academia é justamente o
  que mais sofre" (HANDOFF).

## Alternativas consideradas

- Railway — pago.
- Postgres do próprio Render — apagado em 30 dias no free.

## Consequências

- Cold start medido de **73 s** (2026-09-10) e **77,7 s** (2026-12-03), contra os
  "30 a 60 s" da documentação; ~400 ms por chamada acordada, porque a API ficou
  em Oregon (padrão do Render) e o banco em São Paulo.
- Gerou a [janela de 90 s](2026-09-10-janela-de-retentativa-medida.md), o
  [ping que não funcionou](2026-09-16-ping-do-github-actions-removido.md) e o
  monitor externo.
- O fechamento semanal e as conquistas viraram
  [preguiçosos](2026-08-28-fechamento-semanal-preguicoso.md): um servidor que
  dorme não roda cron.
- **Substituída** em 2026-12-03 pelo [Supabase híbrido](2026-12-03-supabase-hibrido.md).

## Relacionadas

- [Deploy atual](../arquitetura/deploy-atual.md)
- [Pesquisa de hospedagem](../pesquisas/hospedagem-e-supabase.md)
