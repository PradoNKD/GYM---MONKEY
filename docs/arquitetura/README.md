---
title: Arquitetura
type: mapa
tags: [arquitetura]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Mapa das notas de arquitetura — stack, modelo de dados, rotas, deploy, testes, frontend e ambiente local.
---

# Arquitetura

- [Stack](stack.md) — React + Vite + PWA, NestJS + Prisma + Postgres, versões e
  o que muda na Fase 0
- [Modelo de dados](modelo-de-dados.md) — cada modelo do Prisma, garantias de
  banco e o porquê
- [Rotas da API](rotas-da-api.md) — todas as rotas, autenticação, e por que
  leituras escrevem
- [Deploy atual](deploy-atual.md) — Pages + Render (Oregon) + Neon, variáveis,
  `/health`, CORS, monitor externo *(a ser substituído pela Fase 0)*
- [Testes e CI](testes-e-ci.md) — suítes, como rodar, jobs do CI, Dependabot,
  mutação plantada
- [Frontend](frontend.md) — telas e abas, router por hash, tema, tipografia, PWA
- [Ambiente local](ambiente-local.md) — Node 24 e PostgreSQL 17 portáteis nesta
  máquina, armadilhas do Node 26 e do npm 11

Veja também: [regras de negócio](../regras/README.md) e
[Supabase híbrido](../decisoes/2026-12-03-supabase-hibrido.md), o destino da
arquitetura.
