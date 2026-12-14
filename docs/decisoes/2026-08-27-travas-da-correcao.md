---
title: Travas da correção de treino
type: decisao
tags: [regra, treino, backend]
status: vigente
date: 2026-08-27
created: 2026-12-03
updated: 2026-12-03
summary: Usuário comum só corrige o fim, uma vez por sessão, dentro de 6 h do início e com aumento máximo de 60 min; supervisor tem só a janela de 6 h.
---

# Travas da correção de treino

## Contexto

A correção auditada da v0.9 registrava tudo e não impedia nada. A auditoria de
segurança de 2026-08-27 mostrou, no dev, que ela era o caminho para **fabricar
treino** (3 min viraram 62 min num dia 9 dias atrás; uma segunda correção levou
a streak de 1 para 3). No mesmo dia, um usuário em produção esticou o fim 4 h à
frente e uma sessão de 1 min virou 240 min contáveis.

## Decisão

Para usuário comum: o **início não se mexe**; **uma correção por sessão**; o fim
cabe em **6 h** do início (vale também para supervisor); o aumento de duração é
de no máximo **60 min**, medido na duração bruta, com base zero em
`AUTO_CLOSED`. Commits `eb0cc06` e `988f64f`; ferramenta de reversão em
`c54308c`.

## Por quê

- Início travado: é dele que sai o `dayKey`, ou seja, em que dia o treino conta;
  "esqueci de finalizar" nunca precisa mexer nele.
- Uma por sessão: o golpe medido precisou de duas.
- 6 h e não "mesmo dia": quem treina 23:30–00:30 atravessa a meia-noite.
- +60 min: 4 h cabe em 6 h e é exatamente o teto contável — o abuso vivia na
  folga entre as regras. Reduzir não infla nada.

## Alternativas consideradas

- Regra de "mesmo dia" para o fim — barraria o treino que cruza a meia-noite.
- Só a janela de 6 h — insuficiente, provado em produção.

## Consequências

- A trava não desfaz o passado: `npm run reverter-correcao` reverte gravando uma
  correção nova (trilha somente-append).
- Testar com conta supervisor dá falso negativo.
- O registro de treino (Fases A e B) ficou fora da trava de propósito.
- A tela ganhou `corrigivel` e erro dentro do formulário.

## Relacionadas

- [Correção auditada](../regras/correcao-auditada.md)
- [WorkoutSession substitui TimeEntry](2026-08-25-workoutsession-substitui-timeentry.md)
