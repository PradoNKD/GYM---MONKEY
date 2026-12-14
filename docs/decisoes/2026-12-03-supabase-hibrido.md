---
title: Migrar para o Supabase híbrido
type: decisao
tags: [infra, deploy, supabase, auth, backend]
status: vigente
date: 2026-12-03
created: 2026-12-03
updated: 2026-12-14
summary: Sair de Render (Oregon) + Neon para Supabase em São Paulo — Postgres, Auth e uma Edge Function com as rotas de hoje.
---

# Migrar para o Supabase híbrido

## Contexto

O primeiro acesso do dia levava **77,7 s** e cada chamada acordada ~400 ms: o
Render free dorme, e a API fica no Oregon enquanto o banco está em São Paulo.
O Render não tem região na América do Sul. Detalhes em
[hospedagem e Supabase](../pesquisas/hospedagem-e-supabase.md).

## Decisão

Postgres e Auth do Supabase em `sa-east-1`, e **uma** Edge Function `api`
(Hono, Deno) fixada em `sa-east-1` com as mesmas rotas de hoje. Render e Neon
saem depois de uma semana estável.

- O navegador **não lê tabelas direto** nesta fase: várias leituras escrevem
  (`GET /sessions` fecha sessões abandonadas, fecha semanas e avalia
  conquistas). RLS ligado sem política para `anon`. Leitura direta vira
  otimização posterior, rota por rota.
- Services reescritos com **Drizzle** (Prisma não roda no Deno), via pooler de
  transação (6543, `prepare: false`).
- Regras puras (`semanas.ts`, `conquistas.ts`, `regras.ts`, `tempo.ts`, ...)
  migram quase como estão, com os testes.
- ~~Usuários importados no Auth com o **mesmo UUID** e o **mesmo hash
  bcrypt**.~~ **Revisto em 2026-12-14:** a produção começa do zero, sem migrar
  usuários nem histórico do Neon ([diário](../diario/2026-12-14.md)).
- *Confirm email* desligado: o SMTP padrão do Supabase só entrega para a
  equipe do projeto, e a aprovação do supervisor (`active`) já é o portão.
- Dev em **dois projetos na nuvem** (`gym-monkey-dev`, `gym-monkey`), sem
  Docker; testes de SQL e da função rodam contra o Postgres local.

## Alternativas consideradas

- **Supabase total** (RLS + funções SQL, sem servidor): reescreveria toda regra
  em SQL, e uma política esquecida expõe dados.
- **Manter o Nest no Fly.io São Paulo**: um dia de trabalho, ~US$ 0–5/mês com
  cartão. Resolveria a latência, mas não é Supabase.

## Consequências

- Some o cold start de 70+ s; tudo em São Paulo.
- Projeto free pausa após 7 dias sem uso — irrelevante com uso diário, chato no dev.
- A migração vem **antes** das rotinas (Fase 1), para não escrever tudo duas vezes.

## Relacionadas

- [Fases do produto](../produto/fases.md)
- [Fim do congelamento e do reparo](2026-12-03-fim-do-congelamento-e-reparo.md)
- [Cofre no repositório](2026-12-03-cofre-obsidian-no-repositorio.md)
