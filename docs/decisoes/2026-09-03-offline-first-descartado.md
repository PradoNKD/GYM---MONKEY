---
title: Offline-first descartado
type: decisao
tags: [frontend, produto]
status: vigente
date: 2026-09-03
created: 2026-12-03
updated: 2026-12-03
summary: Fila de sync offline não será feita. Não reofertar sem o dono trazer o assunto; o gatilho para reabrir é alguém perder um treino por falta de sinal.
---

# Offline-first descartado

> **Não reofertar** sem que o dono do produto traga o assunto.

## Contexto

O offline-first com fila de sync estava na lista da v1.1. Antes de construir, o
custo real foi mapeado.

## Decisão

Descartado pelo dono: *"não é o momento; talvez se o projeto expandir"*. No lugar
entrou o par **nova tentativa na leitura + verificação na escrita**
([regra](../regras/cold-start-e-falha-de-rede.md)), que ataca a dor medida (o
cold start, todo dia, com sinal ótimo) em vez da suposta (falta de sinal na
academia, que ninguém tinha verificado).

## O que exigiria (registrado para se um dia mudar)

Três dos quatro itens não são código, são projeto:

1. **Aceitar horário do cliente com desconfiança** — a v0.9 fixou que o horário
   nasce no servidor. Seria uma rota que marca a sessão com origem `CLIENT` e
   revalida (nada no futuro, janela de 6 h, teto de aumento): o horário entra
   como alegação, não como fato.
2. **Idempotência** — chave gerada no celular e guardada no servidor; sem ela,
   uma fila é uma máquina de duplicar registros.
3. **Reconciliar duas verdades na tela** — streak, meta e conquistas vêm do
   servidor; um toque pendente provavelmente apareceria como item separado que
   não soma em nada até confirmar. É aqui que mora o risco de desfazer a v0.9.
4. **Onde guardar a fila** — `localStorage` não serve (síncrono, e o iOS limpa
   dados de PWA após ~7 dias sem uso); seria IndexedDB, com Background Sync onde
   existir (no iOS não existe).

## Alternativas consideradas

O próprio offline-first, com o custo acima.

## Consequências

**O gatilho para reabrir é evidência, não calendário:** alguém perder um treino
por falta de sinal.

## Relacionadas

- [Escrita se verifica, não se repete](2026-09-03-escrita-se-verifica-nao-se-repete.md)
- [Armadilhas descartadas](../produto/armadilhas-descartadas.md)
