---
title: Rotas da API
type: nota
tags: [arquitetura, backend, auth]
status: estavel
created: 2026-12-03
updated: 2026-12-16
summary: Todas as rotas dos controllers do NestJS — método, caminho, autenticação e o que cada uma faz, incluindo as leituras que escrevem.
---

# Rotas da API

Levantado dos controllers em `backend/src/**/**.controller.ts`. Base em produção:
`https://gym-monkey-api.onrender.com`. Todas as rotas passam pelo
`ValidationPipe` global (`whitelist` + `forbidNonWhitelisted`: campo extra no
corpo → 400) e pelo throttler `default` (30/min por IP, por rota).

**Autenticação:** "JWT" = `Authorization: Bearer <token>` validado pela
`JwtStrategy` (usuário existente e `active`). "Supervisor" = JWT + `SupervisorGuard`.

> **Na Edge Function `api` (Fase 0, passo 5)** as rotas ficam iguais, com o
> prefixo `/api` (o nome da função). O que muda:
>
> - `POST /auth/register` e `POST /auth/login` **saem**: o front fala direto
>   com o Supabase Auth (`signUp` com o nome no metadata, `signInWithPassword`).
>   O rate limit dessas duas passa a ser o do próprio Auth.
> - **Nova:** `GET /api/auth/me` (token do Supabase) devolve
>   `{ id, name, email, role }`, ou **403** com o aviso de conta pendente. O front
>   chama logo depois de entrar, no lugar do `user` que vinha no login.
> - "JWT" passa a ser o token do Supabase Auth: assinatura pelo JWKS do projeto,
>   emissor `<SUPABASE_URL>/auth/v1`, audiência `authenticated`, e o perfil lido a
>   cada requisição (`exigirLogin` + `exigirContaAtiva` em `api/auth.ts`).
>   Desativar alguém continua cortando o acesso na requisição seguinte.
> - Erros no mesmo formato do Nest (`{ statusCode, message, error }`).
> - Validação à mão em `api/validacao.ts`, com as regras do `ValidationPipe`:
>   campo desconhecido → 400 (`property x should not exist`), mensagens no
>   texto do class-validator, e UUID inválido no caminho → 400 como o
>   `ParseUUIDPipe`.
> - Sem o throttler `default` por enquanto (decisão a tomar antes do corte).
> - Todas as rotas abaixo já existem na função (passo 5, 2026-12-11), com os
>   e2e do Nest portados para `supabase/functions/api/e2e/`.

## Abertas

| Método | Caminho | Faz |
|---|---|---|
| `GET` | `/health` | `SELECT 1` no banco; `{"status":"ok","database":"up","version":"<sha>"}` ou **503** `{"status":"error","database":"down"}` |
| `POST` | `/auth/register` | Cria conta **inativa**; responde `pending_approval`. 5/min por IP; 409 se o e-mail existe |
| `POST` | `/auth/login` | Devolve `{ accessToken, user }`. 401 genérico; 403 se pendente. 5/min por (IP + e-mail) |

## Sessões — `/sessions` (JWT)

| Método | Caminho | Faz |
|---|---|---|
| `GET` | `/sessions?cursor=&limite=` | Histórico paginado por cursor (1–50, padrão 20) **+ resumo** da home: treino em andamento, streak diária e recorde, semana, meta (`SemanasService.resumo`), conquistas novas, `freshStart`, regras. **Escreve:** fecha sessões abandonadas (apagando as séries sem ✓), fecha semanas pendentes, aplica meta agendada e grava conquistas |
| `POST` | `/sessions/toggle` | Abre ou fecha o treino; horário do servidor. 400 em cooldown. Ao fechar, apaga as séries sem ✓ na mesma transação |
| `GET` | `/sessions/semanas` | Semanas fechadas (até 12), depois de fechar as pendentes |
| `GET` | `/sessions/mapa` | Janela e dias com treino contável para o [mapa do ano](../regras/mapa-do-ano.md) |
| `GET` | `/sessions/conquistas` | Catálogo completo de marcos e recordes (avalia antes) |
| `POST` | `/sessions/conquistas/vistas` | Marca as festas como vistas (`seenAt`) |
| `PUT` | `/sessions/meta` | Agenda a meta nova (3–6) para a semana seguinte |
| `PATCH` | `/sessions/:id` | [Correção auditada](../regras/correcao-auditada.md); dono ou supervisor (no treino de outra pessoa, a resposta vem sem o registro) |
| `PATCH` | `/sessions/:id/registro` | [Registro Fase A](../regras/registro-do-treino-fase-a.md); fora da trava; **só o dono** ([decisão](../decisoes/2026-12-14-supervisor-sem-acesso-ao-registro.md)) |
| `GET` | `/sessions/:id/corrections` | Trilha de auditoria da sessão; dono ou supervisor |

Não existe `DELETE` de sessão, de propósito.

## Exercícios — `/exercicios` (JWT)

| Método | Caminho | Faz |
|---|---|---|
| `GET` | `/exercicios` | Catálogo da pessoa, mais usados primeiro (autocompletar) |
| `GET` | `/exercicios/:id/progressao` | Pontos por dia e recorde de carga |
| `GET` | `/exercicios/:id/ultima-vez?ignorar=<sessionId>` | Último treino com o exercício, só séries feitas (base do "repetir" e da coluna ANTERIOR) |
| `GET` | `/exercicios/treino/:sessionId` | Séries do treino, agrupadas por exercício |
| `PUT` | `/exercicios/treino/:sessionId` | Substitui as séries de um exercício no treino (idempotente); cria o exercício se o nome é novo. Cada série aceita `tipo` e `feita` opcionais; com o treino fechado, a série sem `feita` é gravada como feita e a com `feita: false` não é gravada |
| `DELETE` | `/exercicios/treino/:sessionId/:exerciseId` | Tira o exercício do treino |

Ver [séries e cargas](../regras/series-e-cargas-fase-b.md).

## Usuários — `/users` (Supervisor)

| Método | Caminho | Faz |
|---|---|---|
| `GET` | `/users` | Lista sem `passwordHash`, pendentes primeiro |
| `PATCH` | `/users/:id` | Muda `active` e/ou `role`; 403 se o supervisor tentar se desativar ou se rebaixar |

Não existe rota de exclusão de usuário.

## Legado — `/time-entries` (JWT)

| Método | Caminho | Faz |
|---|---|---|
| `GET` | `/time-entries` | Os `TimeEntry` antigos da pessoa, só leitura |

`POST /toggle`, `PATCH /:id` e `DELETE /:id` foram **removidos** em 2026-08-27
(404 para qualquer um) — ver [decisão](../decisoes/2026-08-27-time-entries-somente-leitura.md).
O `backend/README.md` ainda lista o `POST /time-entries/toggle` — está
desatualizado.

## Por que as leituras escrevem

Não há job agendado (o backend dorme no plano free), então abrir o app **é** o
job: fechamento semanal, auto-encerramento e conquistas acontecem na leitura,
de forma idempotente. Por isso, na [Fase 0](../produto/fases.md), o navegador não
pode simplesmente ler as tabelas com RLS: as rotas são portadas como estão para
uma Edge Function.

## Relacionadas

- [Modelo de dados](modelo-de-dados.md)
- [Autenticação e aprovação](../regras/autenticacao-e-aprovacao.md)
- [Fechamento semanal preguiçoso](../decisoes/2026-08-28-fechamento-semanal-preguicoso.md)
