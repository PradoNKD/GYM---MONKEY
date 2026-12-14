---
title: Cofre do Obsidian dentro do repositório
type: decisao
tags: [cofre]
status: vigente
date: 2026-12-03
created: 2026-12-03
updated: 2026-12-03
summary: A pasta docs/ é o cofre do Obsidian, versionada no git, com links Markdown relativos para funcionar também no GitHub.
---

# Cofre do Obsidian dentro do repositório

## Contexto

O dono do produto quer tudo documentado num cofre do Obsidian para não perder
nada do projeto. O repositório já tinha a convenção de que a documentação vive
nele (um `git clone` entrega o contexto inteiro).

## Decisão

- `docs/` é o cofre. Configuração compartilhada (`.obsidian/app.json`,
  `templates.json`) vai para o git; layout de painéis e cache não.
- **Links Markdown relativos** e arquivos em kebab-case, para os mesmos
  arquivos funcionarem no Obsidian e no GitHub.
- Documentos longos existentes ficam no lugar; notas atômicas os resumem.
- Convenções em [como usar este cofre](../como-usar-este-cofre.md).

## Alternativas consideradas

- Cofre separado em `Área de Trabalho\Banco\` (OneDrive) — não iria para o
  GitHub nem acompanharia as branches.
- Dentro do cofre pessoal *Cérebro 2* — misturaria com notas pessoais.
- `[[wikilinks]]` — mais idiomático no Obsidian, mas o GitHub não os entende.

## Consequências

Nota e código mudam no mesmo commit. Renomear e mover só pelo Obsidian.

## Relacionadas

- [Início](../inicio.md)
