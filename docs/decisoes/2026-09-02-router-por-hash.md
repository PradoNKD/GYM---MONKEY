---
title: Router próprio por hash
type: decisao
tags: [frontend, arquitetura, deploy]
status: vigente
date: 2026-09-02
created: 2026-12-03
updated: 2026-12-03
summary: As abas usam rotas de hash (#/treino) num router próprio, porque o GitHub Pages não tem fallback de SPA.
---

# Router próprio por hash

## Contexto

A v1.1 trocou a tela única por três abas (Treino / Histórico / Perfil). O
frontend é servido pelo GitHub Pages. Commit `70c6784`.

## Decisão

Router próprio em `frontend/src/rota.ts`, por hash (`#/treino`), sem biblioteca.
O hash é a fonte da verdade; os componentes só conhecem `useAba`.

## Por quê

"O motivo não é economia de bytes": o GitHub Pages serve arquivo estático e
**não tem fallback de SPA**, então com rota de caminho um F5 em `/historico`
devolveria 404. Com hash o servidor nunca vê a rota, e o botão voltar do aparelho
funciona de graça. São três abas, sem rota aninhada nem parâmetro.

## Alternativas consideradas

- Rota de caminho com `404.html` duplicando o `index.html` — "truque que depende
  de detalhe de hospedagem".
- Biblioteca de router — desnecessária para três abas.

## Consequências

- Quando a v2.0 (ou a Fase 1) pedir rota com parâmetro, a troca por biblioteca é
  em `rota.ts`.
- O teste de mutação mostrou que dava para quebrar a leitura do hash na abertura
  com a suíte verde; vieram os testes "abre na aba que a URL pede" e "botão voltar
  troca de aba".
- Se a hospedagem do front mudar na Fase 0, o motivo pode deixar de existir — a
  decisão continua válida enquanto o front estiver no Pages.

## Relacionadas

- [Frontend](../arquitetura/frontend.md)
