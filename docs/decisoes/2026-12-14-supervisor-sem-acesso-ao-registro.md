---
title: Supervisor sem acesso ao registro pessoal do treino
type: decisao
tags: [lgpd, regra, backend]
status: vigente
date: 2026-12-14
created: 2026-12-14
updated: 2026-12-14
summary: Só o dono grava e lê o registro do próprio treino (tipos, esforço, nota); o supervisor continua corrigindo horários, mas a resposta vem com o registro vazio.
---

# Supervisor sem acesso ao registro pessoal do treino

## Contexto

O revisor de PR achou, no PR #28, um conflito com a
[restrição 3](../produto/restricoes-permanentes.md): o supervisor vê
frequência, nunca as anotações pessoais. Na função `api`:

- `PATCH /sessions/:id/registro` aceitava o supervisor no treino de qualquer
  pessoa. Como a resposta traz o registro inteiro, gravar também era ler (até
  com corpo vazio, que não escreve nada).
- `PATCH /sessions/:id` (correção de horário), feito pelo supervisor no treino
  de outra pessoa, devolvia a nota, o esforço e os tipos dela.

A [regra do registro](../regras/registro-do-treino-fase-a.md) registrava isso
como comportamento ("o supervisor, o de qualquer um"). Nenhuma tela levava o
supervisor até os treinos dos outros, então ninguém usou; o acesso só existia
pela API.

## Decisão

O dono pediu a correção (2026-12-14):

- **Só o dono anota o próprio treino.** O supervisor recebe 403 no registro de
  outra pessoa, como qualquer outro usuário.
- **O supervisor continua corrigindo horários** de qualquer um (a correção
  mexe em frequência, que ele pode ver), mas a resposta sai com o registro
  vazio (`workoutTypes: []`, `effort: null`, `note: null`). O banco não muda:
  esconder na resposta não apaga nada.

## Por quê

- A restrição 3 vale mais que a conveniência: anotação pessoal é do dono.
- Fechar só a escrita não bastaria, porque a resposta do registro devolve o
  registro.
- Os campos continuam na resposta, vazios, para não quebrar quem conta com o
  formato.

## Consequências

- Testes e2e novos: o supervisor leva 403 no registro alheio (e a nota fica
  intacta); a correção feita por ele volta sem o registro; a do dono continua
  com o registro. Com o comportamento antigo plantado de volta, os dois
  primeiros falham; o terceiro guarda o erro oposto (esconder do próprio dono).
- O `revisor-de-pr` passou a cobrar essa regra.
- Rota de leitura nova que devolva sessões de outra pessoa (ranking, painel do
  supervisor) segue a mesma regra: sem o registro.
- Publicação: muda só a função `api`; vai para o `dev` e depois para a
  produção, com o OK do dono. Sem migration.

## Relacionadas

- [Restrições permanentes](../produto/restricoes-permanentes.md)
- [Registro do treino — Fase A](../regras/registro-do-treino-fase-a.md)
- [Correção auditada](../regras/correcao-auditada.md)
- [Rotas da API](../arquitetura/rotas-da-api.md)
