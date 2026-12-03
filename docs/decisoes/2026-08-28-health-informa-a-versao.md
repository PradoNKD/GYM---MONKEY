---
title: /health informa a versão do build
type: decisao
tags: [deploy, backend]
status: vigente
date: 2026-08-28
created: 2026-12-03
updated: 2026-12-03
summary: O /health devolve o SHA curto do commit no ar, para confirmar um deploy sem criar conta de teste em produção.
---

# /health informa a versão do build

## Contexto

Em 2026-08-27 subiu a trava de +1 h na correção, que só aparece para usuário
comum. Não havia como confirmar da rua se o deploy tinha pegado: o supervisor não
esbarra na regra, e criar conta de teste em produção é irreversível (não há rota
de exclusão de usuário).

## Decisão

`GET /health` devolve `version` com o SHA curto (7 caracteres) de
`RENDER_GIT_COMMIT` (ou `GIT_COMMIT` / `SOURCE_VERSION`), e `desconhecida` quando
não há. Nunca lança. Commit `5af064c`.

## Por quê

"Uma linha no health check resolve isso para sempre, em toda versão futura." O
SHA é informação pública (repositório público).

## Alternativas consideradas

Criar conta de teste em produção — irreversível; abrir o painel do Render a cada
dúvida.

## Consequências

- O `version` mostra o último commit que chegou ao build do **backend**: fica
  atrás do `HEAD` quando o commit é só de frontend.
- Na Fase 0 a variável do Render deixa de existir; a função precisará de outra
  fonte de versão.

## Relacionadas

- [Deploy atual](../arquitetura/deploy-atual.md)
