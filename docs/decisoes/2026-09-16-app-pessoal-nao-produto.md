---
title: App pessoal, não produto
type: decisao
tags: [produto]
status: vigente
date: 2026-09-16
created: 2026-12-03
updated: 2026-12-03
summary: O Gym Monkey é app pessoal mais um grupo pequeno de convidados; v1.2, v1.3 e v2.x foram canceladas e o roadmap virou um filtro.
---

# App pessoal, não produto

## Contexto

O roadmap deixava a "ambição" (pessoal, portfólio ou SaaS) em aberto **de
propósito** até a v1.3, quando passaria a decidir arquitetura (cobrança,
isolamento entre grupos). O plano supunha versões em ordem e usuários se
acumulando. O app ficou completo até a v1.1 em 2026-09-02 e seguiu com **um
usuário**. Commit `1f7be78`.

## Decisão

Decisão do dono: **app pessoal mais um grupo pequeno de acesso liberado, não um
produto vendável.** v1.2 e v1.3 canceladas — "apagadas, não adiadas" — e o
geofence/QR (v2.x) junto. O roadmap foi substituído por um filtro:

> **"Eu ou alguém que eu convidei usaria isso nesta semana?"**

## Por quê

A decisão chegou cedo não porque a v1.3 se aproximou, mas porque **a v1.2 ficou
sem ninguém para servir**: cada item dela pressupõe um grupo, e um painel "quem
sumiu" que vigia uma pessoa — o dono do app — não é funcionalidade. O filtro é
respondível hoje, ao contrário de "isso ajudaria um grupo de academia genérico?".

## Alternativas consideradas

Seguir o roadmap e decidir a ambição na v1.3 — a premissa (usuários acumulando)
não se confirmou.

## Consequências

- **Cancelado:** painel "quem sumiu", fila de sessões suspeitas, export CSV/PDF
  para RH, multi-grupo com convite, placar, pontos STEP UP, duelo 1x1,
  geofence/QR, aprovação por e-mail.
- **Sobreviveu com prioridade nova:** a [Fase B](2026-09-16-portao-da-fase-b-vira-voce-quer.md).
  Seguem de pé retrospectiva mensal/anual, recap semanal por e-mail, comprovante
  compartilhável e onboarding de instalação.
- **O que se perde:** o grupo como mecanismo de constância.
- As restrições de CLT e CREF encolhem para "nada clínico, nada invasivo"; a de
  LGPD continua inteira.
- Em 2026-12-03 a [gamificação solo](2026-12-03-gamificacao-solo-sem-foto.md)
  reafirmou a decisão.

## Relacionadas

- [Visão](../produto/visao.md)
- [Histórico de versões](../produto/historico-de-versoes.md)
- [Restrições permanentes](../produto/restricoes-permanentes.md)
