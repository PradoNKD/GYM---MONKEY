---
title: Rate limit do login por conta
type: decisao
tags: [auth, backend]
status: vigente
date: 2026-08-27
created: 2026-12-03
updated: 2026-12-03
summary: O limite apertado do login conta por (IP + e-mail), não só por IP, para quem erra a senha na academia não travar o login dos outros.
---

# Rate limit do login por conta

## Contexto

O login tinha 5 tentativas por minuto **por IP**. Na academia todos saem pelo
mesmo IP.

## Decisão

Throttler `por-conta` (5/min) contado por **IP + e-mail normalizado**, só nas
rotas marcadas com `@LimitePorConta()` (hoje, o login). O teto por IP continua
pelo throttler `default` (30/min por rota). Commit `8015b33`.

## Por quê

Com o limite por IP, quem errasse a senha travava o login dos outros — "rate
limit virando negação de serviço contra o próprio grupo". O e-mail é normalizado
como no `AuthService`, senão alternar maiúsculas daria cota nova; o teto por IP
impede um IP de rodar e-mails diferentes à vontade.

Medido depois: Ana errando 7× → `401 ×5, 429, 429`; Bruno, no mesmo IP, → `401`
(passou); Ana em caixa alta → `429`.

## Alternativas consideradas

Manter só por IP — descartado pelo efeito acima.

## Consequências

- O `@nestjs/throttler` virou peça que não pode ser removida, e isso
  [bloqueia o NestJS 12](2026-09-02-nestjs-12-e-prisma-7-adiados.md).
- Na Fase 0 o rate limit do login passa a ser o do Supabase Auth.

## Relacionadas

- [Autenticação e aprovação](../regras/autenticacao-e-aprovacao.md)
