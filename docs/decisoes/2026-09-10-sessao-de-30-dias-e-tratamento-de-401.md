---
title: Sessão de 30 dias e tratamento de 401
type: decisao
tags: [auth, frontend, backend]
status: vigente
date: 2026-09-10
created: 2026-12-03
updated: 2026-12-03
summary: O JWT passa de 12 h para 30 dias, e o app finalmente trata 401 voltando ao login — sustentado pela consulta ao banco a cada requisição.
---

# Sessão de 30 dias e tratamento de 401

## Contexto

O token expirava em 12 h e **ninguém tratava 401**: o app mostrava
"Unauthorized", em inglês, em vermelho, com um "Tentar de novo" que falharia para
sempre. A única saída era achar Perfil → Sair sozinho. Commit `4b2803e`.

## Decisão

- JWT de **30 dias** (`signOptions: { expiresIn: '30d' }`).
- A camada de api avisa sessão expirada quando o servidor responde 401 **numa
  rota que mandou token** — e só nesse caso.
- `tokenExpirado` lê o `exp` do token na abertura; **na dúvida responde "não
  expirou"**.

## Por quê

- Com 12 h praticamente toda visita caía vencida, e digitar e-mail e senha antes
  de treinar é o atrito que faz desistir.
- **Token longo não é acesso irrevogável:** o `validate` da `JwtStrategy`
  consulta o banco a cada requisição e recusa conta inativa — travado pelo teste
  "lanca UnauthorizedException quando a conta foi desativada". **Se essa consulta
  sair um dia, o prazo tem de encolher junto.**
- Só 401 com token: senão o 401 de "senha errada" faria o login dizer "sua sessão
  expirou" a quem nunca esteve logado.
- Na dúvida, "não expirou": um erro de leitura no cliente nunca pode expulsar
  quem está logado — quem decide é o servidor.
- Ler o `exp` na abertura evita esperar um cold start de mais de um minuto só
  para ouvir "entre de novo".

## Alternativas consideradas

A fonte não registra outro prazo considerado.

## Consequências

- Mutação plantada: comparar `exp` em milissegundos em vez de segundos
  expulsaria todo mundo a cada abertura — há teste.
- Na [Fase 0](2026-12-03-supabase-hibrido.md) o token passa a ser o do Supabase
  (1 h, renovado pelo `supabase-js`); na prática a sessão longa continua.

## Relacionadas

- [Autenticação e aprovação](../regras/autenticacao-e-aprovacao.md)
