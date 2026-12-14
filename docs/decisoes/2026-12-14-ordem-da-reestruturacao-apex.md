---
title: Ordem da reestruturação para o APEX
type: decisao
tags: [produto, testes, gamificacao]
status: vigente
date: 2026-12-14
created: 2026-12-14
updated: 2026-12-14
summary: A reestruturação para o APEX anda em quatro etapas — CI da função api, troca de marca, Fase 1 e Fase 2 — com a faxina do Nest depois do backup do Neon.
---

# Ordem da reestruturação para o APEX

## Contexto

Com a Fase 0 no ar (produção no Supabase desde 2026-12-14) e o
[modelo APEX](2026-12-14-apex-xp-niveis-e-ranking.md) decidido, faltava dizer
em que ordem o projeto vira APEX. Um ponto pesava antes de tudo: o CI ainda
testava o backend Nest, que não serve mais o site, e **não testava a função
`api`**, que é o que está em produção. Toda mudança da Fase 1 e da Fase 2 passa
por essa função.

## Decisão

Confirmada com o dono em 2026-12-14, nesta ordem:

| # | Etapa | O que entra |
|---|---|---|
| 1 | **Trocar o CI** | Sai o job do Nest; entra um job com Deno + Postgres 17 que roda lint, checagem de tipos e as 36 suítes da função `api`. O Dependabot para de olhar o `backend/`. |
| 2 | **Troca de marca para APEX** | Nome, mascote lobo, visual escuro com azul elétrico, ícone e manifesto do PWA, títulos. O app continua em português. Feita **depois do CI, na mesma conversa**, para o dono revisar uma coisa por vez. |
| 3 | **[Fase 1](../produto/fases.md)** | Rotinas estilo Hevy, tipos de série, coluna ANTERIOR, descanso, recordes e resumo do treino. |
| 4 | **[Fase 2 — APEX](../produto/fases.md)** | XP e níveis → missões → ranking mensal com títulos. |
| — | **Faxina do Nest** | Por volta de 21/12, depois do backup do Neon e do desligamento do Render e do Neon: apagar `backend/` e o código antigo (rota do ponto, colunas do congelamento). |

O *.md* de ideias que o dono ainda vai mandar é cruzado com este plano e com a
[decisão do APEX](2026-12-14-apex-xp-niveis-e-ranking.md) quando chegar, antes
da etapa seguinte.

## Alternativas consideradas

- **Marca antes do CI**: a marca mexe só no front, que já tem CI, mas tudo que
  vem depois (Fase 1 e 2) mexe na função sem teste automático no PR.
- **Marca em paralelo, noutra sessão**: possível, mas o dono preferiu revisar
  uma coisa por vez.
- **Manter o job do Nest até apagar o `backend/`**: gastaria minutos de CI
  testando código que não está no ar.

## Consequências

- A partir do PR do CI, todo PR roda os testes da função contra um Postgres 17
  novo, com as migrations de `supabase/migrations` — o mesmo schema do
  Supabase. Ver [testes e CI](../arquitetura/testes-e-ci.md).
- O `backend/` fica sem CI e sem Dependabot até ser apagado. Mexer nele não tem
  mais rede de segurança — e não deve ser preciso.
- O andamento fica na seção *Reestruturação APEX* de
  [fases](../produto/fases.md).

## Relacionadas

- [APEX — marca, XP, níveis e ranking](2026-12-14-apex-xp-niveis-e-ranking.md)
- [Fases do produto](../produto/fases.md)
- [Testes e CI](../arquitetura/testes-e-ci.md)
- [Diário de 2026-12-14](../diario/2026-12-14.md)
