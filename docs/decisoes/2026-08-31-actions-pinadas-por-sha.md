---
title: GitHub Actions pinadas por SHA
type: decisao
tags: [infra, testes]
status: vigente
date: 2026-08-31
created: 2026-12-03
updated: 2026-12-03
summary: Toda action é fixada por SHA de 40 caracteres, com permissões mínimas por job e Dependabot para não envelhecer.
---

# GitHub Actions pinadas por SHA

## Contexto

O scan do GitGuard de 2026-08-31 trouxe 8 findings da mesma regra,
`github-actions-mutable-action-tag`, um por linha `uses:`.

## Decisão

Commit `64a9601`:

- as 8 actions pinadas por **SHA de 40 caracteres**, com a versão em comentário;
- CI com `permissions: contents: read`;
- no deploy do Pages, `pages: write` e `id-token: write` só no job de deploy;
- `${{ vars.VITE_API_URL }}` passa por `env:`, não interpolado no `run:`;
- `.github/dependabot.yml` para atualizar SHA e comentário.

## Por quê

- **Tag do Git se move:** quem controla a action reaponta `v4` e o build seguinte
  executa outro código, sem commit nem revisão nossa — aconteceu com a
  `tj-actions/changed-files` em março de 2025.
- `permissions` limita o estrago quando a pinagem falhar.
- O job de build roda `npm ci` (código de terceiros) e não precisa da chave de
  publicação.
- `${{ }}` vira texto antes do shell existir: um valor com aspas ou `;` viraria
  comando.
- Pinar sem atualizador vira dívida: o SHA não muda nem quando a versão nova
  conserta uma falha.

## Alternativas consideradas

A fonte não registra alternativas à pinagem.

## Consequências

- Os PRs do Dependabot de actions são mergeados **um de cada vez** e verificados
  no site publicado, não só no workflow verde.
- "Relatório limpo não é app seguro": o scan não olha regra de negócio (isolamento
  entre usuários foi verificado à mão em 2026-08-27).

## Relacionadas

- [Testes e CI](../arquitetura/testes-e-ci.md)
