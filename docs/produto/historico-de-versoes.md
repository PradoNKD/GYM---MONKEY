---
title: Histórico de versões
type: nota
tags: [produto]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Linha do tempo do Gym Monkey — protótipo, v0.9, v1.0, v1.1, Fases A e B do registro, versões canceladas e o novo escopo de 2026-12-03.
---

# Histórico de versões

Datas tiradas do `git log` e do [PRÓXIMOS PASSOS](../PROXIMOS-PASSOS.md). Onde
os dois divergem, a nota diz.

## Antes do roadmap (julho e agosto de 2026)

| Data | O que entrou | Commit |
|---|---|---|
| 2026-07-23 | Protótipo de check-in/check-out (front puro) | `6cdd51d` |
| 2026-07-30 | Migração para React + Vite | `7d178be` |
| 2026-08-10 | Backend com autenticação e persistência por usuário; rebrand com identidade estilo GymRats | `c9d7307`, `3e13cb5` |
| 2026-08-14 | Duração calculada, correção/exclusão de registros; PWA instalável | `943acd9`, `8e3448c` |
| 2026-08-17 | Streak e resumo semanal (calculados no cliente); rate limit no login | `af1e0d7`, `031ed55` |
| 2026-08-18 | Testes (backend e frontend), CI, [Postgres no lugar de SQLite](../decisoes/2026-08-18-postgres-no-lugar-de-sqlite.md), endurecimento para produção | `5024139`, `9545c37`, `34de999` |
| 2026-08-24 | Deploy preparado e no ar ([stack gratuita](../decisoes/2026-08-18-stack-gratuita-pages-render-neon.md)); [aprovação por supervisor](../decisoes/2026-08-24-aprovacao-de-contas-pelo-supervisor.md) | `d9fac0b`, `42b1a0c`, `8640586` |
| 2026-08-25 | Roadmap v0.9 → v2.0 documentado | `5305148` |

> **Divergência:** o [HANDOFF](../HANDOFF.md) diz "deploy concluído e validado
> ponta a ponta em 2026-08-18", mas os commits de preparo e de "marca o deploy
> como concluído" são de 2026-08-24. Em 2026-08-18 o HANDOFF ainda listava os
> passos 3 a 5 do deploy como pendentes.

## v0.9 — Fundação (2026-08-26/27)

A [sessão de treino](../regras/sessao-de-treino.md) vira entidade
(`WorkoutSession`), com `Group` + `Membership`, `User.timezone`, auditoria
`SessionCorrection`, streak e resumo calculados no servidor e backfill dos
`TimeEntry`. No mesmo dia: tema claro/escuro e polimento mobile (antecipados da
v1.1), auditoria de segurança e as [travas da correção](../regras/correcao-auditada.md).

Commits de 2026-08-26 e 2026-08-27; o PRÓXIMOS PASSOS registra a entrega em
2026-08-27. Decisão: [WorkoutSession substitui TimeEntry](../decisoes/2026-08-25-workoutsession-substitui-timeentry.md).

## v1.0 — Hábito honesto (2026-08-28 e 2026-08-31)

- **2026-08-28** (`096d5b1`): [meta semanal como contador principal](../decisoes/2026-08-28-meta-semanal-como-contador-principal.md),
  streak de semanas, [congelamento e reparo](../decisoes/2026-08-28-congelamento-e-reparo.md),
  modo recomeço, [fechamento preguiçoso](../decisoes/2026-08-28-fechamento-semanal-preguicoso.md)
  e `/health` com a versão do build.
- **2026-08-31** (`5603da4`, `9957d2e`): [mapa do ano](../regras/mapa-do-ano.md)
  e [conquistas](../regras/conquistas.md) (16 marcos, 3 recordes, fresh start).
  v1.0 completa.

## Registro de treino — Fase A (2026-08-28)

Pedido dos usuários, antecipado da v2.0 (`eb9fcef`): tipo de treino, esforço 1–5
e nota no check-out. Ver [registro Fase A](../regras/registro-do-treino-fase-a.md)
e [registro em duas fases](../decisoes/2026-08-25-registro-de-treino-em-duas-fases.md).

## v1.1 — Front melhor (2026-09-02 e 2026-09-03)

- **2026-09-02**: três abas (Treino / Histórico / Perfil) com
  [router por hash](../decisoes/2026-09-02-router-por-hash.md), dicas `?`,
  tipografia em 8 degraus com guarda (`70c6784`, `677d8b9`, `476d8e2`).
- **2026-09-03**: [cold start e falha de rede](../regras/cold-start-e-falha-de-rede.md)
  tratados (seis commits); [offline-first descartado](../decisoes/2026-09-03-offline-first-descartado.md).
- **2026-09-10**: [janela de 90 s medida](../decisoes/2026-09-10-janela-de-retentativa-medida.md)
  e [sessão de 30 dias com 401 tratado](../decisoes/2026-09-10-sessao-de-30-dias-e-tratamento-de-401.md) (`4b2803e`).

Ficaram pendentes da v1.1: onboarding de instalação do PWA (hoje só há a dica
flutuante `InstallPrompt`) e o comprovante compartilhável (absorvido pelo resumo
ao finalizar da [Fase 1](fases.md)).

## Registro de treino — Fase B (2026-09-16)

Catálogo de exercícios que se monta sozinho, séries com carga em gramas, "última
vez" e gráfico de progressão (`3e774a5`, `6d37c96`). Ver
[séries e cargas](../regras/series-e-cargas-fase-b.md).

## Canceladas

| Versão | Foco | Itens | Cancelada em |
|---|---|---|---|
| v1.2 | Supervisor | painel "quem sumiu", fila de sessões suspeitas, export CSV/PDF para RH, aprovação por e-mail | 2026-09-16 |
| v1.3 | Social | multi-grupo com convite por link, placar semanal, pontos e níveis STEP UP, duelo 1x1, aba Grupo | 2026-09-16 |
| v2.x | Condicional | geofence / QR na academia | 2026-09-16 |

Motivo: [app pessoal, não produto](../decisoes/2026-09-16-app-pessoal-nao-produto.md).
As especificações de pontos (STEP UP) e de placar com salvaguardas continuam
registradas no PRÓXIMOS PASSOS, só como referência.

**Não cancelada, não iniciada:** v1.4 — notificações (recap semanal por e-mail
primeiro, Web Push Android-first, teto de 3 por semana). O recap por e-mail
"segue de pé" segundo a decisão de 2026-09-16, mas não está em nenhuma das
[fases atuais](fases.md).

## 2026-12-03 — novo escopo

Fase 0 (Supabase e fim do congelamento), Fase 1 (rotinas estilo Hevy), Fase 2
(gamificação solo). Ver [fases](fases.md) e o [diário](../diario/2026-12-03.md).

## Relacionadas

- [Decisões](../decisoes/README.md)
- [Visão](visao.md)
