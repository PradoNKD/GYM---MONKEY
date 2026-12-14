---
title: Autenticação e aprovação
type: regra
tags: [regra, auth, backend, frontend]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: Cadastro nasce inativo até o supervisor aprovar; JWT de 30 dias só com sub, papel lido do banco a cada requisição; rate limit por IP e por conta; política de senha; 401 devolve ao login.
---

# Autenticação e aprovação

## A regra

### Cadastro e aprovação

- `POST /auth/register` (`name` 2–80, `email` até 254, `password`) cria a conta
  **inativa** (`active = false`) e **não loga**: responde
  `{ status: "pending_approval" }`. E-mail é normalizado (trim + minúsculas).
- Todo usuário novo nasce vinculado ao grupo padrão `gym-monkey`.
- Um **supervisor** (`role = SUPERVISOR`) libera a conta no painel:
  `GET /users` lista (sem `passwordHash`) e `PATCH /users/:id` muda `active` e
  `role`.
- **Trava anti-lockout:** o supervisor não pode se desativar nem se rebaixar.
- **Primeiro supervisor** só por script:
  `npm run set-role -- <email> <USER|SUPERVISOR>` (também marca `active = true`).
  Não existe auto-promoção pela API.

### Senha

- Mínimo **8** caracteres, máximo 72, com **pelo menos uma letra e um número**.
- Hash **bcrypt**, 10 rounds.

### Login e token

- `POST /auth/login` devolve `{ accessToken, user }`.
- Mensagem **única** para e-mail inexistente ou senha errada (401); conta
  pendente recebe 403, **checado só depois da senha**.
- O JWT carrega **só `sub`** (mais `iat`/`exp`) e vale **30 dias**.
- O **papel não vai no token**: a `JwtStrategy` lê o usuário no banco a cada
  requisição e recusa conta inexistente ou **inativa** (401 "Conta desativada").
- Só `/health` e `/auth/*` são abertos; todo o resto exige `Bearer`.

### Rate limit (`@nestjs/throttler`)

| Throttler | Limite | Onde |
|---|---|---|
| `default` | 30/min **por IP, por rota** | todas as rotas |
| `por-conta` | 5/min por **(IP + e-mail normalizado)** | só rotas com `@LimitePorConta()` — hoje o login |
| `@Throttle` no cadastro | 5/min por IP | `POST /auth/register` |

`trust proxy = 1`, para o IP real vir do `X-Forwarded-For` do primeiro proxy.

### No front

- A sessão fica no `localStorage` (`gym-monkey.auth`).
- Na abertura, `tokenExpirado` lê o `exp` do próprio token; vencido, descarta.
  **Na dúvida responde "não expirou"** — quem decide é o servidor.
- Um **401 numa rota que mandou token** dispara `avisarSessaoExpirada`, que faz
  logout e mostra "sua sessão expirou" no login. O 401 de senha errada (sem
  token) **não** dispara.

## Por quê

- **Aprovação manual:** fecha o cadastro aberto; era o mecanismo inicial de um
  grupo fechado ([decisão](../decisoes/2026-08-24-aprovacao-de-contas-pelo-supervisor.md)).
- **Senha antes da aprovação:** o login não revela quais e-mails existem.
- **Papel lido do banco:** desativar alguém corta o acesso na requisição
  seguinte, e token roubado não carrega papel falso (testado com `sub` trocado,
  assinatura falsa e `alg=none`: 401 nos três).
- **30 dias:** com 12 h praticamente toda visita caía vencida, e digitar e-mail e
  senha antes de treinar é o atrito que faz desistir. Token longo **não é acesso
  irrevogável** por causa da consulta ao banco — se ela sair, o prazo tem de
  encolher ([decisão](../decisoes/2026-09-10-sessao-de-30-dias-e-tratamento-de-401.md)).
- **401 tratado:** antes o app mostrava "Unauthorized", em inglês, com um "Tentar
  de novo" que falharia para sempre.
- **Rate limit por conta:** com 5/min por IP, na academia todos saem pelo mesmo
  IP e quem errasse a senha travava o login dos outros
  ([decisão](../decisoes/2026-08-27-rate-limit-do-login-por-conta.md)).
- **Sem cookie httpOnly:** front em `github.io` e API em `onrender.com` são
  origens diferentes; o cookie seria de terceiros, justo o que os navegadores
  estão desligando. A mitigação é não ter XSS (zero `dangerouslySetInnerHTML` e
  `eval`).
- **Fail-fast do `JWT_SECRET`:** sem segredo forte (32+ caracteres, sem
  placeholder) o app não sobe — sem ele, tokens seriam assinados com segredo
  indefinido.

## Casos de borda

- **Enumeração no cadastro:** o 409 "já existe um usuário com este e-mail"
  revela quem tem conta. Ficou para a v1.2 (cancelada) — continua em aberto.
- **Não existe rota de exclusão de usuário.** Por isso não se cria conta de teste
  em produção.
- Guards rodam antes do `ValidationPipe`: sem `email` válido no corpo, a
  requisição cai no balde do IP — o lado seguro de errar.
- `NestJS 12` está bloqueado enquanto o `@nestjs/throttler` não aceitar
  ([decisão](../decisoes/2026-09-02-nestjs-12-e-prisma-7-adiados.md)).
- Na [Fase 0](../produto/fases.md) tudo isto passa para o Supabase Auth (token de
  1 h renovado pelo `supabase-js`); `active` continua sendo o portão. A
  produção começa do zero: as contas de hoje não são migradas, e a primeira
  conta nova vira supervisor por SQL.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/auth/auth.service.ts` | `register`, `login`, mensagens |
| `backend/src/auth/auth.module.ts` | JWT de 30 dias |
| `backend/src/auth/jwt.strategy.ts` | Validação no banco a cada requisição |
| `backend/src/auth/supervisor.guard.ts` | Exige `SUPERVISOR` |
| `backend/src/auth/limite-por-conta.decorator.ts` | `@LimitePorConta()` e `chavePorConta` |
| `backend/src/app.module.ts` | Throttlers `default` e `por-conta` |
| `backend/src/auth/dto/register.dto.ts` | Política de senha |
| `backend/src/users/users.controller.ts`, `users.service.ts` | Painel e anti-lockout |
| `backend/src/config/env.validation.ts` | Fail-fast de `JWT_SECRET` e `DATABASE_URL` |
| `backend/scripts/set-role.ts` | Bootstrap do supervisor |
| `frontend/src/sessao.ts` | `tokenExpirado`, aviso de expiração |
| `frontend/src/api.ts` | 401 com token → aviso |
| `frontend/src/AuthContext.tsx`, `AuthScreen.tsx`, `AdminScreen.tsx` | Sessão, login/cadastro, painel |

## Relacionadas

- [Cold start e falha de rede](cold-start-e-falha-de-rede.md)
- [Rotas da API](../arquitetura/rotas-da-api.md)
