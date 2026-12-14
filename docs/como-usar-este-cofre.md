---
title: Como usar este cofre
type: guia
tags: [cofre]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Convenções do cofre do Obsidian do Gym Monkey — pastas, propriedades, tags e links.
---

# Como usar este cofre

A pasta `docs/` do repositório **é** o cofre do Obsidian. Abra no Obsidian com
*Open folder as vault* apontando para `Gym-Monkey/docs`. Tudo aqui vai para o git
junto com o código: um `git clone` entrega a documentação inteira, e a nota muda
no mesmo commit da mudança que ela descreve.

Ponto de entrada: [Início](inicio.md).

## Links

**Links Markdown relativos, não `[[wikilinks]]`.** O GitHub não entende
wikilink, e estes arquivos também são lidos lá. O Obsidian monta grafo e
backlinks com link Markdown do mesmo jeito, e já está configurado
(`.obsidian/app.json`) para criar links nesse formato.

- Arquivos em **kebab-case, sem acento**: `meta-semanal-e-streak.md`.
- Mover ou renomear **dentro do Obsidian**, para os links se atualizarem.
- Toda nota nova é linkada de pelo menos um mapa (o `README.md` da pasta).

## Pastas

| Pasta | O que guarda |
|---|---|
| [produto](produto/README.md) | Visão, restrições permanentes, fases e escopo |
| [regras](regras/README.md) | Regras de negócio como estão no código hoje |
| [arquitetura](arquitetura/README.md) | Stack, modelo de dados, rotas, deploy, testes, ambiente local |
| [decisoes](decisoes/README.md) | Uma nota por decisão, com o porquê (ADR) |
| [pesquisas](pesquisas/README.md) | Pesquisas e engenharia reversa que embasaram decisões |
| [diario](diario/README.md) | Uma nota por dia de trabalho: o que mudou, o que ficou pendente |
| `modelos` | Modelos do plugin *Templates* |
| `anexos` | Imagens e arquivos anexados |

Os documentos longos da raiz (`HANDOFF`, `PROXIMOS-PASSOS`, `AMBIENTE-DE-TESTE`,
`MANTER-ACORDADO`, `TESTE-MOBILE`) continuam onde estão: o README do projeto e o
histórico de commits apontam para eles. As notas atômicas resumem e linkam.

`README.md` de cada pasta é o **mapa** dela: o GitHub o mostra ao abrir a pasta,
e no Obsidian ele é a nota de navegação.

## Propriedades

Toda nota começa com este bloco (os painéis dependem dos nomes serem sempre os
mesmos):

```yaml
---
title: Título legível
type: nota        # nota | mapa | decisao | pesquisa | diario | regra | guia
tags: [treino]    # só do vocabulário abaixo
status: estavel   # ver abaixo
created: 2026-12-03
updated: 2026-12-03
summary: Uma linha dizendo do que a nota trata.
---
```

- `status` em decisão: `vigente`, `proposta`, `substituida`, `revogada`.
- `status` nas demais: `rascunho`, `estavel`, `desatualizada`.
- Decisões têm também `date` (quando foi decidida) e, se trocadas por outra,
  `substituida_por` com o link.

## Tags (vocabulário fechado)

`produto` · `regra` · `arquitetura` · `infra` · `deploy` · `supabase` · `auth` ·
`dados` · `treino` · `gamificacao` · `streak` · `frontend` · `backend` ·
`testes` · `lgpd` · `pesquisa` · `cofre`

Tag nova só entra adicionando aqui primeiro.

## Painel

[painel.base](painel.base) lista decisões e notas por status. Usa o **Bases**,
nativo do Obsidian desde a 1.9 — não precisa de plugin.

## Modelos

Ative o plugin nativo **Templates** (Configurações → Plugins principais); a pasta
`modelos` já está configurada. Há modelos de decisão, diário, regra e pesquisa.
