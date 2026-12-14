---
title: Registro do treino — Fase A
type: regra
tags: [regra, treino, backend, frontend]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: No check-out, até 3 tipos de treino, esforço 1–5 e uma nota de 280 caracteres — tudo opcional, fora de qualquer contagem e fora da trava de correção.
---

# Registro do treino — Fase A

## A regra

Ao finalizar o treino, o formulário de registro **abre sozinho** na aba Treino.
Três campos, **todos opcionais**:

- **Tipo de treino** (`workoutTypes`): até **3** de `PEITO`, `COSTAS`, `PERNAS`,
  `OMBROS`, `BRACOS`, `ABDOMEN`, `CARDIO`, `CORPO_INTEIRO`, `OUTRO`. Repetidos são
  descartados mantendo a ordem de escolha.
- **Esforço percebido** (`effort`): inteiro de **1 a 5**. Tocar no já marcado
  desmarca.
- **Nota** (`note`): até **280** caracteres; espaço em branco vira nulo.

Rota própria: `PATCH /sessions/:id/registro`.

- **Campo ausente não mexe; `null` limpa.** Corpo vazio não é erro e não escreve.
- **Nada disso entra em contagem**: rótulo não decide streak, meta, placar nem
  conquistas.
- **Fica fora da trava de correção**: editar é livre e ilimitado; o lápis de
  correção continua disponível.
- **Só o dono** anota o próprio treino. O supervisor não anota nem lê o registro
  de ninguém (restrição 3): leva 403, e a correção de horário que ele faz no
  treino de outra pessoa volta com o registro vazio
  ([decisão](../decisoes/2026-12-14-supervisor-sem-acesso-ao-registro.md)).
- Os limites (`tiposMax`, `esforcoMin`, `esforcoMax`, `notaMax`) vêm do servidor
  em `resumo.regras.registro`, para a tela não repeti-los.

## Por quê

- Pedido que **veio dos usuários** ("quero registrar os exercícios que fiz"),
  antecipado da v2.0 em 2026-08-28. Fase A leve primeiro, conforme a decisão de
  [registro em duas fases](../decisoes/2026-08-25-registro-de-treino-em-duas-fases.md).
- **Abre no check-out**: é o momento de maior intenção; pedir depois é pedir para
  quem já guardou o celular.
- **Lista de tipos, não valor único**: "peito e tríceps" é o caso comum; forçar
  um só empurraria a maioria para `OUTRO` e estragaria o sinal.
- **Opcional sempre**: o check-out sustenta streak e meta; fricção ali
  arriscaria a métrica que já funciona para ganhar uma que ainda não existe.
- **Fora da trava**: a trava existe porque horário decide o que conta; gastar a
  única correção para consertar um erro de digitação puniria justamente o
  comportamento que a fase quer estimular. Daí a rota separada de
  `PATCH /sessions/:id`.
- **Ausente ≠ nulo**: sem essa distinção, salvar só o esforço apagaria a nota —
  "o bug mais caro possível nesta tela", com teste de mutação provando que é pego.
- **Esforço é percepção, não medida clínica** ([LGPD](../produto/restricoes-permanentes.md)).
- **A nota era a evidência para decidir a Fase B**: se as pessoas escrevessem
  "supino 4x10 com 40kg", o registro estruturado se justificava. A métrica seria
  uma consulta (sessões com algum campo preenchido ÷ total), sem painel, de
  propósito (`temRegistro`). O portão depois mudou — ver
  [portão da Fase B](../decisoes/2026-09-16-portao-da-fase-b-vira-voce-quer.md).

## Casos de borda

- Treino **em andamento** não oferece o registro na lista do histórico.
- Migration `20260828181025_registro_de_treino_fase_a`: aditiva e anulável.
- `workoutTypes` sempre vem na resposta (lista vazia quando não há), para a tela
  não tratar "campo que às vezes vem".

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/registro.ts` | Limites, `normalizarRegistro`, `normalizarTipos`, `normalizarNota`, `temRegistro` (puro) |
| `backend/src/sessions/dto/anotar-sessao.dto.ts` | Validação, com `null` aceito em todo campo |
| `backend/src/sessions/sessions.service.ts` | `anotar` |
| `backend/prisma/schema.prisma` | `WorkoutSession.workoutTypes`, `effort`, `note`; enum `WorkoutType` |
| `frontend/src/RegistroTreino.tsx` | O formulário |
| `frontend/src/rotulos.ts` | Rótulos dos tipos |

## Relacionadas

- [Séries e cargas — Fase B](series-e-cargas-fase-b.md)
- [Correção auditada](correcao-auditada.md)
