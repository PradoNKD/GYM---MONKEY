---
title: Fase 1 revista — sugestões por grupo e esforço calculado
type: decisao
tags: [produto, treino]
status: vigente
date: 2026-12-16
created: 2026-12-16
updated: 2026-12-16
summary: A Fase 1 passa a seis PRs. Entra uma lista base de exercícios por grupo muscular (PR 2), a anotação vira observação curta, e o esforço de 1 a 5 sai para o app calcular a intensidade pela carga perto do recorde.
---

# Fase 1 revista — sugestões por grupo e esforço calculado

## Contexto

Testando o PR 1 no `dev`, o dono olhou o cartão "O que você treinou?" que
aparece ao finalizar o treino e apontou dois problemas:

1. **Anotar exercício em texto livre.** A anotação ainda traz o exemplo
   "supino 4x10 com 40kg", herança da [Fase A](../regras/registro-do-treino-fase-a.md),
   de antes das séries existirem. Ele quer que o app **sugira os exercícios do
   grupo** (dia de peito: variações de supino, crucifixo, voador/peck deck) e
   abra os campos para preencher.
2. **Esforço de 1 a 5.** Dar nota ao próprio esforço é subjetivo. O app deveria
   medir o treino e dizer se foi leve, moderado ou intenso.

Ele pediu também as ideias da [pesquisa do GymRats](../pesquisas/gymrats-engenharia-reversa.md)
para o registro de treino. A pesquisa já concluiu que o GymRats quase não
registra força (musculação conta só como minutos) e que a referência é o Hevy.

## Decisão

Fechado com o dono em 2026-12-16. **A Fase 1 passa de cinco para seis PRs:**

| # | Entrega | O que muda |
|---|---|---|
| 1 | **Séries com tipo, ✓ e coluna ANTERIOR** | Sem mudança ([plano](2026-12-16-plano-da-fase-1.md)). |
| 2 | **Exercícios sugeridos por grupo** (novo) | Lista base de exercícios por grupo muscular. Tocar em "Peito" no registro mostra as sugestões, e um toque abre kg e repetições. A anotação vira uma **observação** curta e opcional, abaixo dos exercícios. Sai a pergunta de esforço de 1 a 5. |
| 3 | **Rotinas (fichas)** | Como no plano, montadas com a lista do PR 2, com **nota fixa por exercício** (Hevy) e **salvar o treino feito como rotina** (GymRats e Hevy). |
| 4 | **Treino pela rotina** | Como no plano (descanso automático ao marcar ✓), mais: **topo com duração, séries feitas e volume** (Hevy), **trocar e reordenar exercício** no meio do treino (GymRats e Hevy) e **vibrar ao marcar ✓** (GymRats; só no Android). |
| 5 | **Recordes por exercício** | Sem mudança, com aviso na hora. |
| 6 | **Resumo ao finalizar** | Como no plano, mais a **intensidade calculada**: leve, moderado ou intenso. |

Atualização em 2026-12-16: a lista do PR 2 abre também no "+ Exercício" do
treino em andamento, e não só no cartão ao finalizar. Testando, o dono achou
rasa essa seção: hoje ela abre um campo em branco que só sugere o que a pessoa
já digitou, e vem vazia numa conta nova. Com o PR 2, os botões por grupo e a
busca aparecem nos dois lugares, com os exercícios da própria pessoa primeiro.
A seção chega completa com as rotinas (PR 3) e o treino pela rotina (PR 4), que
abre já preenchida.

**Intensidade pela carga perto do recorde** (escolha do dono). Cada série que
conta é comparada com o 1RM estimado do próprio recorde naquele exercício. Série
perto do máximo, ou de falha, pesa como intensa. O treino recebe uma das três
palavras. Os limites exatos se decidem no PR 6, com os recordes do PR 5 prontos.
Sem séries anotadas, ou sem recorde anterior no exercício, o app não calcula: é
melhor não mostrar nada do que chutar.

## Por quê

- **Sugestão antes das rotinas:** a rotina precisa de uma lista para escolher
  exercícios. Feita antes, a rotina já nasce usando a lista, e o registro de hoje
  melhora sem esperar a ficha.
- **Observação curta, e não sumir com ela:** há coisas que não cabem em campo
  ("academia cheia", "troquei de aparelho").
- **Carga perto do recorde:** é como se mede intensidade em musculação (% do
  1RM). Comparar o volume com os treinos recentes não percebe a série pesada e
  curta.

## Alternativas consideradas

- **Sugestões junto com as rotinas:** um PR só, mas grande demais para revisar.
- **Tirar a anotação de vez:** descartada, pelo motivo acima.
- **Intensidade pelo volume comparado aos últimos treinos:** mais simples, mas
  erra no treino de força com poucas repetições.
- **Só tirar a pergunta de esforço, sem cálculo:** perderia o que o dono pediu.
- **Ficam para depois da Fase 1:** supersérie e calculadoras de anilhas e de
  aquecimento (Hevy).
- **Ficam fora:** importar treino do relógio ou do Apple Health (GymRats). O app
  é um site (PWA) e não tem acesso a esses dados.

## Consequências

- **Lista curada, só como sugestão.** O [catálogo que se monta sozinho](2026-09-16-catalogo-de-exercicios-que-se-monta-sozinho.md)
  continua: nome digitado vira exercício da pessoa. A lista base só sugere
  nomes, e escolher um deles cria o exercício da pessoa como hoje. O medo
  daquela decisão ("meu exercício não está aqui") não volta, porque digitar
  continua livre.
- **A lista sugere nomes, nunca séries, repetições ou carga.** Assim a
  [restrição 4](../produto/restricoes-permanentes.md) (CREF) segue atendida:
  quem monta o treino é a própria pessoa.
- **A observação não pede dado de saúde.** O texto de exemplo do campo não
  sugere dor, lesão, peso ou medida ([restrição 3](../produto/restricoes-permanentes.md),
  zero dado clínico).
- **O esforço já salvo fica no banco e no histórico.** A coluna `effort` não
  é apagada; o PR 2 só para de perguntar. As notas da
  [Fase A](../regras/registro-do-treino-fase-a.md) mudam no PR 2, junto com o
  código.
- No iPhone o site não consegue vibrar, e isso fica dito na tela.

## Relacionadas

- [Plano da Fase 1 — treinos no estilo Hevy](2026-12-16-plano-da-fase-1.md)
- [Catálogo de exercícios que se monta sozinho](2026-09-16-catalogo-de-exercicios-que-se-monta-sozinho.md)
- [Registro de treino em duas fases](2026-08-25-registro-de-treino-em-duas-fases.md)
- [GymRats — engenharia reversa](../pesquisas/gymrats-engenharia-reversa.md)
- [Fases do produto](../produto/fases.md)
