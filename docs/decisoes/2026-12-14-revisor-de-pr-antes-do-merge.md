---
title: Revisor de PR antes de todo merge
type: decisao
tags: [testes, arquitetura]
status: vigente
date: 2026-12-14
created: 2026-12-14
updated: 2026-12-14
summary: Todo PR passa pelo agente revisor-de-pr (tech lead adaptado ao projeto) antes de o dono decidir o merge; roda no Claude Code, só lê e não comenta no GitHub.
---

# Revisor de PR antes de todo merge

## Contexto

O dono trouxe um prompt genérico de *code review* (persona de engenheiro
Staff, Clean Architecture e DDD, quatro pilares, severidades e veredito) para
criar um agente que faça o papel de tech lead e leia todo PR antes do merge.
Com a reestruturação para o APEX, muitos PRs vão mexer na função `api`, nas
migrations e no front ao mesmo tempo, e quem decide o merge é uma pessoa só.

## Decisão

- Existe o agente **`revisor-de-pr`** em `.claude/agents/revisor-de-pr.md`,
  versionado no repositório. Ele lê o diff inteiro, o CI do PR, as
  [restrições permanentes](../produto/restricoes-permanentes.md) e as decisões
  vigentes, e devolve um parecer com severidade (🔴 bloqueante, 🟡 importante,
  🔵 sugestão) e veredito.
- O `CLAUDE.md` da raiz manda **rodar o revisor em todo PR antes de pedir o
  merge**. Bloqueante aberto impede o pedido de merge. O parecer vai para o
  dono na conversa; vira comentário no PR só se ele pedir.
- O revisor **só lê**: não edita, não comenta, não faz push, merge nem deploy.

Do prompt original ficaram: não ser linter humano, explicar o porquê, propor a
solução, as três severidades e o veredito com checklist. Mudou:

| Prompt original | No projeto |
|---|---|
| Clean Architecture, DDD, hexagonal | O padrão que existe: regras puras em `_shared/regras`, serviços, rotas finas no `app.ts`; `api.ts` e `autenticacao.ts` no front. Proibido sugerir abstração "para o futuro". |
| Contexto em branco para preencher | Stack, camadas e convenções reais, com caminhos de arquivo |
| Quebra de contrato genérica | **Ordem de publicação**: o merge publica o front na hora, mas função e migrations sobem à mão. O parecer diz o que publicar, onde e quando. |
| Segurança genérica | Rota fora do laço de portões do `app.ts`, IDOR pelo id do token, RLS sem política para o navegador, `security definer` com `search_path` |
| — | [Restrições permanentes](../produto/restricoes-permanentes.md) (sem foto nem dado clínico, ranking só com apelido e sem quem não treinou, CREF) e decisões vigentes do cofre |
| — | Regras do APEX: XP e ranking calculados no servidor, idempotentes, XP fora do ranking; fuso da pessoa; peso em gramas |
| — | Limites do plano grátis (2 s de CPU, 500 MB) |
| — | Cofre atualizado no mesmo PR; arquivos que nunca entram; repositório público |

## Alternativas consideradas

- **Usar o prompt como veio**: a persona de Staff com DDD empurraria camadas e
  abstrações que um app de grupo fechado não precisa, e não sabe nada do que
  quebra aqui (ordem de publicação, restrições, regras do APEX).
- **Reaproveitar o `revisor-tech-lead` do usuário**: ele é do projeto
  *minhas-financas* (dinheiro, sync offline, Cloudflare). O nome diferente
  evita que um encubra o outro.
- **GitHub Action com o Claude comentando em cada PR**: automático de verdade,
  mas pede uma chave de API nos secrets do repositório, custa por uso e põe
  segredo num workflow que roda código de PR. Fica para depois, se o grupo
  crescer ou entrar outra pessoa programando.

## Consequências

- Todo PR feito com o Claude Code neste repositório passa pelo revisor. PR
  aberto por outra pessoa, sem o Claude, só é revisado se o dono pedir.
- O revisor custa uma rodada de agente por PR (e mais uma a cada correção de
  bloqueante).
- Quando uma regra do projeto mudar (nova restrição, nova camada, outro
  processo de deploy), o `.claude/agents/revisor-de-pr.md` muda no mesmo PR.

## Relacionadas

- [Testes e CI](../arquitetura/testes-e-ci.md)
- [Ordem da reestruturação para o APEX](2026-12-14-ordem-da-reestruturacao-apex.md)
- [Restrições permanentes](../produto/restricoes-permanentes.md)
- [Diário de 2026-12-14](../diario/2026-12-14.md)
