---
title: Meta semanal e streak de semanas
type: regra
tags: [regra, streak, gamificacao, backend]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Meta de 3 a 6 dias por semana, trocável só para a semana seguinte; bateu, a streak de semanas sobe; não bateu, zera. Fechamento preguiçoso, modo recomeço. Congelamento e reparo saíram em 2026-12-03.
---

# Meta semanal e streak de semanas

> **Mudou em 2026-12-03:** congelamento e reparo foram removidos do código
> ([decisão](../decisoes/2026-12-03-fim-do-congelamento-e-reparo.md)); até o
> próximo deploy, produção ainda roda a regra antiga.
> Esta nota descreve a regra nova; a mecânica antiga está na seção
> **Histórico**, no fim.

## A regra

- **Meta** = dias distintos com treino contável na semana, de **3 a 6**
  (padrão **3**). A semana é a ISO, segunda a domingo, no fuso da pessoa.
- **Trocar a meta só vale a partir da semana seguinte.** `PUT /sessions/meta`
  grava `metaPendente` e `metaValidaDe` (a próxima segunda); voltar para a meta
  vigente só cancela o agendamento.
- **Fechamento de cada semana:**
  - bateu a meta (`treinos >= meta`) → status `CUMPRIDA`, **streak + 1**;
  - não bateu → status `PERDIDA`, **streak volta a 0**.
- A **streak de semanas** é o número principal da home.
- **Modo recomeço:** com streak 0, nenhum treino na semana corrente e as **4**
  últimas semanas fechadas sem treino (`SEMANAS_DE_AUSENCIA`), a tela troca o
  tom. Não muda número nenhum, só o texto — sem cobrança, sem dizer o que se
  perdeu.
- **Fechamento preguiçoso:** não há job. A semana fecha na primeira leitura
  depois que acabou (`SemanasService.fecharPendentes`, chamado em
  `GET /sessions` e `GET /sessions/semanas`). A semana corrente nunca é fechada.
- Quem nunca treinou não tem semana fechada: o histórico começa na semana do
  primeiro treino contável.
- Reconstrói até **53 semanas** para trás; ausência maior volta do zero.

## Por quê

- **Semana e não dia:** streak diária pune o descanso — para não perdê-la a
  pessoa treina todo dia, o contrário do que se quer. O limiar de formação de
  hábito medido é 4+ sessões por semana durante 6 semanas (Kaushal & Rhodes,
  *J Behav Med* 2015), e a semana comporta folga
  ([decisão](../decisoes/2026-08-28-meta-semanal-como-contador-principal.md)).
- **Meta só na semana seguinte:** senão bastaria baixar de 5 para 3 no domingo à
  noite para "cumprir" a semana.
- **Zera sem rede de proteção:** decisão do dono em 2026-12-03 — gostou da
  mecânica, mas não a quer mais; regra mais simples e uma a menos para portar no
  Supabase.
- **Preguiçoso, sem job:** no plano free o backend dorme, e 00:05 de segunda é
  justamente quando ele com certeza está dormindo
  ([decisão](../decisoes/2026-08-28-fechamento-semanal-preguicoso.md)).
- **Uma linha por semana com o estado inteiro:** a semana mais recente é, sozinha,
  o estado atual; dá para explicar cada streak olhando as linhas.

## Casos de borda

- **Idempotência:** `WeeklyResult` é único por `(userId, semanaInicio)`; duas
  requisições simultâneas não fecham a mesma semana duas vezes — a perdedora
  adota o que a vencedora gravou.
- A meta agendada entra em vigor **antes** de fechar cada semana, em ordem
  cronológica: semana antiga nunca é julgada por meta que só passou a valer
  depois. Também entra em vigor para quem trocou a meta antes do primeiro treino.
- `WeeklyGoal` é criado na primeira leitura (não no cadastro): quem tinha conta
  antes da v1.0 não precisou de backfill.
- Uma sessão corrigida que muda de `SHORT` para `COMPLETED` numa semana **já
  fechada** não reabre a semana: a linha gravada não é recalculada.
- **Histórico preservado:** semanas antigas `CONGELADA` ou com `reparo = true`
  ficam como estão. `CONGELADA` continua no enum `WeekStatus`, e as colunas
  `tokensDepois`, `streakSalva`, `ultimoReparoEm`, `reparo`,
  `congelamentoUsado` e `cumpridasSeguidas` continuam na tabela, só deixam de ser
  escritas (semana nova fica com o padrão). `tokensDepois` passou a aceitar nulo
  — nulo = "não se aplica" — na migration
  `20261203132624_fim_do_congelamento`.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/sessions/semanas.ts` | Máquina de estados pura: `fecharSemana`, `metaValida`, constantes |
| `backend/src/sessions/semanas.service.ts` | Persistência, `fecharPendentes`, `resumo`, `alterarMeta`, `historico`, modo recomeço |
| `backend/src/sessions/tempo.ts` | `inicioDaSemana`, `semanaDe`, `semanasEntre` |
| `backend/src/sessions/dto/alterar-meta.dto.ts` | Validação da meta |
| `backend/prisma/schema.prisma` | `WeeklyGoal`, `WeeklyResult`, `WeekStatus` |
| `frontend/src/MetaSemana.tsx` | O card principal da home |

## Histórico

Da v1.0 (2026-08-28) até 2026-12-03 a streak tinha duas redes de proteção
([decisão original](../decisoes/2026-08-28-congelamento-e-reparo.md), hoje
revogada):

- **Congelamento:** semana não cumprida com token disponível virava `CONGELADA`
  — a streak não avançava nem zerava. Máximo de **2** tokens; conta nova começava
  com 2; **+1 a cada 4 semanas `CUMPRIDA` seguidas**. Aplicação automática e
  silenciosa (o floco de neve aparecia depois). Na implementação, o token **não
  era gasto com streak 0**, para não consumir em silêncio o recurso de quem
  estava voltando.
- **Reparo:** depois de uma semana `PERDIDA`, fazer `meta + 1` na semana
  seguinte restaurava `streak anterior + 1`. Um por trimestre civil
  (`trimestreDe`). Exigia um treino a mais "porque reparar tem de custar algo".
- Base citada: parâmetros de congelamento do teste A/B do Duolingo.

Removidos por [fim do congelamento e do reparo](../decisoes/2026-12-03-fim-do-congelamento-e-reparo.md).
O marco `REPAROU` das [conquistas](conquistas.md) dependia do reparo.

## Relacionadas

- [Sessão de treino](sessao-de-treino.md)
- [Streak diária como recorde](streak-diaria-como-recorde.md)
- [Conquistas](conquistas.md)
