---
title: Correção auditada
type: regra
tags: [regra, treino, backend, dados]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: Como se corrige um treino — motivo obrigatório, trilha SessionCorrection somente-append, início travado, uma correção por sessão, janela de 6 h, teto de +1 h, e a ferramenta de reversão.
---

# Correção auditada

## A regra

`PATCH /sessions/:id` é a **única porta** por onde um horário vindo do cliente
entra — e por isso é auditada e revalidada.

- **Motivo obrigatório** (3 a 200 caracteres).
- **Trilha somente-append:** cada correção grava em `SessionCorrection` o antes
  e o depois de `startedAt`, `endedAt` e `status`, com autor e motivo, **na mesma
  transação** da alteração. Não existe mudança sem rastro.
- **Passa pelas mesmas regras de duração** (`classificar`): corrigir não é atalho
  para burlar os 20 min nem o teto de 4 h. A sessão corrigida fica com `source`
  `CORRECTION` e o `dayKey` recalculado.
- Não se corrige treino **em andamento**.
- O dono corrige o próprio treino; o supervisor corrige o de qualquer um, mas a
  resposta para ele vem **sem o registro pessoal** (tipos, esforço e nota vazios)
  ([decisão](../decisoes/2026-12-14-supervisor-sem-acesso-ao-registro.md)).

**As travas** (auditoria de 2026-08-27):

| Trava | Usuário comum | Supervisor |
|---|---|---|
| **O início não se mexe** (é dele que sai o `dayKey`) | `startedAt` recusado (400) | pode, auditado |
| **Uma correção por sessão** | a segunda é recusada (400) | sem limite |
| **O fim cabe em 6 h do início** | vale | **vale também** |
| **Aumento máximo de +60 min** (`AUMENTO_MAX_CORRECAO_MIN`) | reduzir é livre; aumentar além disso, 400 | sem teto |
| Fim no futuro, fim antes do início, data inválida | 400 | 400 |

O aumento é medido na **duração bruta** contra uma **base**: em `AUTO_CLOSED` a
base é **zero** (`baseParaAumento`), não os 360 min gravados.

`GET /sessions/:id/corrections` expõe a trilha (dono ou supervisor). A resposta
de cada sessão traz `corrigivel`: falso se está aberta ou já foi corrigida.

## Por quê

**Rastrear não é restringir.** Antes das travas, a correção era o caminho para
**fabricar treino**: medido no dev, uma sessão de 3 min de hoje reescrita como
62 min num dia 9 dias atrás virou `COMPLETED`; uma segunda correção a moveu para
ontem e a streak foi de 1 para 3. A auditoria registrou tudo — e não impediu
nada.

- **Início travado:** corrigir "esqueci de finalizar" nunca precisa mexer no
  início, que o servidor gravou na hora do toque.
- **Uma por sessão:** o golpe medido precisou de duas.
- **Janela de 6 h em vez de "mesmo dia":** quem treina 23:30–00:30 atravessa a
  meia-noite legitimamente. Sem a janela, um fim dias depois era truncado em 4 h
  e qualquer toque de 1 s virava treino contável de 4 h.
- **Teto de +1 h** (relatado em produção pelo Flávio, 2026-08-27): ele pôs o fim
  4 h à frente e uma sessão de 1 min virou 240 min contáveis. **4 h cabe em 6 h**
  e 4 h é exatamente o teto de duração — o abuso vivia na folga entre as duas
  regras. Reduzir não infla nada; aumentar é a única direção abusável.
- **Bruta, não classificada:** medir na duração truncada deixaria esticar de 200
  para 300 min parecendo aumento de 40.
- **Base zero em `AUTO_CLOSED`:** os 360 min são o teto, não uma medida; usá-los
  como base daria uma sessão contável de 4 h de graça.
- **`authorId` anulável com `SET NULL`:** excluir a conta apaga de verdade
  (LGPD) sem destruir a trilha nem ser bloqueado por ela.

Decisão: [travas da correção](../decisoes/2026-08-27-travas-da-correcao.md).

## Reversão de correções antigas

A trava impede correções novas, **não desfaz** as já feitas. Para isso existe
`npm run reverter-correcao` (backend):

```bash
npm run reverter-correcao -- --listar                 # o que foi corrigido
npm run reverter-correcao -- <sessionId>              # SIMULA
npm run reverter-correcao -- <sessionId> --confirmar  # aplica
```

- O original não é adivinhado: vem de `startedAtBefore` / `endedAtBefore` /
  `statusBefore` da **primeira** correção (as seguintes partem de valor já
  corrigido).
- A reversão **grava uma correção nova** (motivo padrão `MOTIVO_REVERSAO`), em
  vez de apagar: a trilha é somente-append, e apagar faria o histórico mentir na
  direção oposta.
- `AUTO_CLOSED` não vira `COMPLETED` de 4 h na volta.
- Depois da reversão a sessão tem duas correções: o dono não corrige mais; só o
  supervisor.
- A sessão de 240 min do Flávio foi **mantida** por decisão (2026-08-28, conta de
  teste); a ferramenta segue disponível.

## Casos de borda

- Testar a trava com conta **supervisor** dá falso negativo — ela pode mexer no
  início por projeto.
- Corrigir para 5 min é aceito e a sessão continua não contando; a tela confirma
  dizendo o resultado, para o número parado da semana não parecer erro.
- O [registro Fase A](registro-do-treino-fase-a.md) e as
  [séries da Fase B](series-e-cargas-fase-b.md) ficam **fora** desta trava.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/sessions.service.ts` | `corrigir` (as quatro travas, transação) e `correcoes` |
| `backend/src/sessions/regras.ts` | `AUMENTO_MAX_CORRECAO_MIN`, `baseParaAumento`, `classificar` |
| `backend/src/sessions/dto/corrigir-sessao.dto.ts` | `startedAt`/`endedAt` ISO 8601 opcionais, `reason` obrigatório |
| `backend/src/sessions/reverter-correcao.ts` | Lógica da reversão (testada) |
| `backend/scripts/reverter-correcao.ts` | Casca de linha de comando |
| `backend/prisma/schema.prisma` | `SessionCorrection` |
| `frontend/src/HistoricoScreen.tsx` | Lápis de correção, erro dentro do formulário, confirmação |

## Relacionadas

- [Sessão de treino](sessao-de-treino.md)
- [Autenticação e aprovação](autenticacao-e-aprovacao.md) — o papel `SUPERVISOR`
