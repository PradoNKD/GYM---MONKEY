---
title: Stack
type: nota
tags: [arquitetura, backend, frontend, infra]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: Tecnologias e versões do Gym Monkey hoje — React 19 + Vite 8 + PWA no front, NestJS 11 + Prisma 6 + Postgres no back — e o que muda na Fase 0.
---

# Stack

## Frontend (`frontend/`)

| Peça | Versão (package.json) | Observação |
|---|---|---|
| React + React DOM | ^19.2 | |
| TypeScript | ~7.0 | `tsc -b` roda no build |
| Vite | ^8.2 | `base` vem de `VITE_BASE` (subcaminho do Pages) |
| vite-plugin-pwa | ^1.3 | manifest + service worker, `registerType: autoUpdate` |
| lucide-react | ^1.37 | ícones |
| Vitest + Testing Library + jsdom | ^4.1 / ^16.3 / ^30 | testes, `css: false` |
| oxlint | ^1.80 | lint |
| @vitejs/plugin-basic-ssl | ^2.3 | HTTPS no `dev:mobile` |
| sharp | ^0.35 | gera os ícones maskable |

Sem biblioteca de router (router próprio por hash), sem biblioteca de estado,
sem biblioteca de datas. Detalhes em [frontend](frontend.md).

## Backend (`backend/`)

| Peça | Versão | Observação |
|---|---|---|
| Node | `engines: >=22 <25` | Render usa `NODE_VERSION=22`; CI usa 24 |
| NestJS | ^11 | `@nestjs/throttler` ^6.5 trava a ida ao 12 |
| Prisma (client e CLI) | ^6.2 | Prisma 7 adiado |
| Passport + passport-jwt, @nestjs/jwt | | JWT de 30 dias |
| bcrypt | ^6.0 | 10 rounds; a 6 abandonou o `node-pre-gyp` |
| class-validator / class-transformer | | `ValidationPipe` global com `whitelist` + `forbidNonWhitelisted` |
| Jest + Supertest + ts-jest | ^29 / ^7 | unitários e e2e |

Datas no fuso da pessoa com `Intl`, sem biblioteca.

## Banco

PostgreSQL. Produção no **Neon** (Postgres 18, região `sa-east-1`); CI com
container `postgres:17` desde 2026-12-14 (mesmo major do Supabase); local com PostgreSQL 17 (ver
[ambiente local](ambiente-local.md)). O SQLite inicial foi trocado em 2026-08-18
([decisão](../decisoes/2026-08-18-postgres-no-lugar-de-sqlite.md)).

## Hospedagem

GitHub Pages (front) + Render free em Oregon (API) + Neon (banco). Ver
[deploy atual](deploy-atual.md) e a
[decisão da stack gratuita](../decisoes/2026-08-18-stack-gratuita-pages-render-neon.md).

## O que muda na Fase 0

Supabase (Postgres + Auth em `sa-east-1`), uma Edge Function `api` em **Hono no
Deno**, acesso ao banco com **Drizzle** (Prisma não roda no Deno) e
`supabase-js` no front. Ver [fases](../produto/fases.md) e
[Supabase híbrido](../decisoes/2026-12-03-supabase-hibrido.md).

## Dependências com aviso conhecido

- `deepmerge-ts` (HIGH, via `prisma` → `@prisma/config`): só o CLI do Prisma o
  alcança, no `migrate deploy`, sem entrada de atacante; nem o Prisma 7 o
  resolve. Fica de propósito.
- `fast-uri` (HIGH, via `vite-plugin-pwa` → `workbox-build` → `ajv`): ferramenta
  de build, não vai para o navegador. Reavaliar quando o `vite-plugin-pwa` subir
  o `workbox-build`.

## Relacionadas

- [Testes e CI](testes-e-ci.md)
- [NestJS 12 e Prisma 7 adiados](../decisoes/2026-09-02-nestjs-12-e-prisma-7-adiados.md)
