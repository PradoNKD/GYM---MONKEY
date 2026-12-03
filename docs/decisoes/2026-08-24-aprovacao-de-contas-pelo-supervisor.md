---
title: Aprovação de contas pelo supervisor
type: decisao
tags: [auth, produto, backend]
status: vigente
date: 2026-08-24
created: 2026-12-03
updated: 2026-12-03
summary: Conta nova nasce inativa e só entra depois que um supervisor libera; o primeiro supervisor é criado por script, nunca pela API.
---

# Aprovação de contas pelo supervisor

## Contexto

O cadastro era aberto: qualquer um com a URL criava conta e entrava. O público
era um grupo fechado. Commit `8640586`.

## Decisão

- `User` ganha `role` (`USER`/`SUPERVISOR`) e `active` (padrão `false`).
- Cadastro **não loga**: responde `pending_approval`.
- Login de conta inativa → 403, checado **depois** da senha.
- A `JwtStrategy` recusa token de conta desativada.
- Painel `/users` (supervisor) com trava anti-lockout.
- Primeiro supervisor por `npm run set-role`.

## Por quê

- Fechar o cadastro aberto para um grupo fechado. A tabela de decisões do
  PRÓXIMOS PASSOS registra que a aprovação manual era **só o mecanismo
  inicial**: expandir depois via verificação por e-mail.
- Senha antes da aprovação: não vazar quais e-mails existem.
- Sem auto-promoção pela API: "seria brecha".
- Anti-lockout: o supervisor não se tranca para fora do painel.

## Alternativas consideradas

- Verificação por e-mail — prevista para a v1.2, que foi cancelada em 2026-09-16.

## Consequências

- Não existe rota de exclusão de usuário; por isso não se cria conta de teste em
  produção.
- Na [Fase 0](../produto/fases.md), `active` continua sendo o portão e o
  *Confirm email* do Supabase fica desligado.

## Relacionadas

- [Autenticação e aprovação](../regras/autenticacao-e-aprovacao.md)
- [App pessoal, não produto](2026-09-16-app-pessoal-nao-produto.md)
