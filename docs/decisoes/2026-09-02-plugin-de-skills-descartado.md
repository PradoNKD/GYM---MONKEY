---
title: Plugin de skills de terceiro descartado
type: decisao
tags: [cofre]
status: vigente
date: 2026-09-02
created: 2026-12-03
updated: 2026-12-03
summary: O plugin mattpocock/skills foi avaliado e não adotado; não voltar a propor sem pedido novo do dono.
---

# Plugin de skills de terceiro descartado

## Contexto

Avaliado o `mattpocock/skills` (MIT, ativo) como apoio ao desenvolvimento com IA.

## Decisão

**Não adotar.** Decisão do dono. **Não voltar a propor sem pedido novo.**

## Por quê

- Seriam úteis só `tdd`, `diagnosing-bugs` e `grill-with-docs`; `code-review` e
  `handoff` duplicariam o que já existe; as de ticket/triagem pressupõem um board
  que o projeto não tem.
- O `setup-matt-pocock-skills`, obrigatório uma vez por repositório, escreve
  `CONTEXT.md`, `CONTEXT-MAP.md`, `docs/adr/`, `docs/agents/` e altera o
  `CLAUDE.md` — scaffolding em cima de uma convenção de documentação que já
  funciona, e em inglês, num projeto todo em português.

## Alternativas consideradas

Adotar só as skills úteis — o setup obrigatório vinha junto.

## Consequências

A documentação segue a convenção própria — hoje, este
[cofre](2026-12-03-cofre-obsidian-no-repositorio.md).

## Relacionadas

- [Armadilhas descartadas](../produto/armadilhas-descartadas.md)
