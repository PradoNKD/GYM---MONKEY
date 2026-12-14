---
title: Ping do GitHub Actions removido, monitor externo no lugar
type: decisao
tags: [infra, deploy]
status: vigente
date: 2026-09-16
created: 2026-12-03
updated: 2026-12-03
summary: O workflow que pingava /health a cada 5 min disparava a cada ~139 min; foi removido e trocado pelo cron-job.org, restrito às 5 h–24 h.
---

# Ping do GitHub Actions removido, monitor externo no lugar

## Contexto

Em 2026-09-10 entrou `.github/workflows/manter-acordado.yml`: `GET /health` de
5 em 5 minutos, das 5 h às 24 h, para o Render free nunca ficar 15 min parado.

## Decisão

Removido em 2026-09-16 (`55540ba`). No lugar, um monitor externo no
**cron-job.org**, com roteiro em [MANTER ACORDADO](../MANTER-ACORDADO.md).

## Por quê

Medido sobre 142 h: intervalo **mediano de 139 min** onde foram pedidos 5; menor
de 92 min; **100 % dos intervalos acima dos 15 min de sono**. 40 disparos onde
caberiam ~1.368. Às 15h46 de uma quarta o `/health` levou 53 s. O agendador do
Actions não tem hora certa e descarta execuções sob carga.

**O modo de falha é a lição:** o workflow falhava alto se `/health` não desse
200 — e as 40 execuções passaram. Os pings não erravam; não eram chamados.
"Verificar que o trabalho deu certo é diferente de verificar que ele aconteceu."

**cron-job.org e não UptimeRobot:** permite restringir horários. O free do
Render dá 750 h/mês; acordado o mês inteiro consome ~744 (sem folga, e estoura com
outro serviço free na conta); das 5 h às 24 h, ~590.

## Alternativas consideradas

- Manter o workflow — não funcionava.
- UptimeRobot — sem restrição de horário.

## Consequências

- A janela de 90 s no cliente continua como rede de segurança.
- Para saber se está funcionando, medir **de fora** (`curl` do primeiro byte),
  inclusive de madrugada, para confirmar que o serviço dorme quando deve.
- Com a [Fase 0](2026-12-03-supabase-hibrido.md), o monitor deixa de ser
  necessário para o cold start do Render; o projeto Supabase free pausa após
  7 dias sem uso, o que o uso diário evita.

## Relacionadas

- [Deploy atual](../arquitetura/deploy-atual.md)
- [Janela de retentativa medida](2026-09-10-janela-de-retentativa-medida.md)
