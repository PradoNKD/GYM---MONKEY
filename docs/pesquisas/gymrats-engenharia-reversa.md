---
title: GymRats — engenharia reversa
type: pesquisa
tags: [pesquisa, treino, gamificacao]
status: estavel
created: 2026-12-03
updated: 2026-12-16
summary: Como o GymRats funciona (check-in, pontuação, social) e por que a referência para treino e carga é o Hevy.
---

# GymRats — engenharia reversa

## Pergunta

O que copiar do GymRats para **montar treinos e anotar cargas**, e que estilo de
gamificação ele usa. Monetização ficou fora da pesquisa de propósito.

## O que se verificou (fontes de 2025–2026)

**O que é.** App de **desafios em grupo com check-in por foto**. Até set/2026 não
tinha registro de força nenhum.

**Check-in.** ➕ → foto/vídeo ou treino importado do aparelho (Apple Health,
Health Connect, Garmin, Fitbit) → título (obrigatório) → descrição, duração,
distância e atividades (opcionais) → escolher os grupos → postar. Várias
atividades por check-in desde nov/2025, sem edição depois de postar.

**Treino e carga.** Aba **Train** "para rotinas e treinos ao vivo" desde
set/2026; reordenar e trocar exercício no meio do treino, vibração a cada série
registrada, salvar treino como rotina. A central de ajuda **não tem nenhum
artigo** sobre ela. Para pontuar, musculação conta só como **minutos**.

**Pontuação** (o administrador do grupo escolhe):

- *Days Active* — no máximo 1 por dia
- Total de check-ins
- *Hustle Points* — pontos por minuto ou km; hábitos somam fixo, "maus hábitos" tiram
- Minutos, distância, passos ou calorias
- Sem pontuação

**Grupos.** *Desafios* têm início e fim; *Clubes* não acabam e o ranking zera por
semana, mês e ano. Times opcionais. Tetos de pontuação por dia/semana/mês contra
farm. Ranking com empate dividido.

**Streak.** Aba de estatísticas "para metas e streaks" e um *flame* semanal
compartilhável. Regra não documentada. **Nenhum congelamento ou dia de folga.**

**Sem medalhas**: no lugar, recaps — card de fim de desafio, calendário mensal
de fotos, melhores do ano.

**Social.** Feed com reações e comentários, chat de grupo e DM, amigos, convite
por link (privado exige aprovação), compartilhar no Instagram.

**Antifraude.** Níveis de verificação definidos pelo admin (só no mesmo dia,
foto dentro da janela do treino, GPS obrigatório), "pose do dia".

## A referência de verdade para treino: Hevy (e Strong)

- Rotinas em pastas → exercícios (biblioteca com busca + personalizados) →
  linhas `SÉRIE | ANTERIOR | KG | REPS | ✓`, RPE opcional.
- **ANTERIOR** mostra a última vez e pré-preenche os valores.
- Tipo de série: aquecimento, normal, drop, falha; aquecimento pode ficar fora
  das estatísticas.
- Marcar ✓ dispara o **descanso automático** do exercício.
- Aviso de **PR ao vivo** (1RM, mais reps, melhor duração).
- Cabeçalho com duração, séries feitas e volume acumulado.
- Superséries, notas fixas por exercício, calculadoras de aquecimento e de anilhas.

## O que se inferiu

- A aba Train do GymRats é nova e rasa; copiá-la seria copiar o que ele ainda
  não sabe fazer.
- A gamificação do GymRats **é social** — sem grupo, sobra a pontuação por
  atividade, os desafios com data e os recaps.

## O que aproveitamos

Ver [fases do produto](../produto/fases.md):

- **Fase 1** copia o fluxo do Hevy sobre a Fase B que já existe. Em
  2026-12-16 entraram também, do GymRats, salvar o treino como rotina, trocar e
  reordenar exercício no meio do treino e vibrar ao marcar ✓ — ver
  [Fase 1 revista](../decisoes/2026-12-16-fase-1-revista-sugestoes-e-esforco.md).
- **Fase 2** pega do GymRats o que funciona solo: pontos por treino, desafio com
  data, recap mensal/anual. Ranking, feed, chat e foto ficam fora — ver
  [gamificação solo](../decisoes/2026-12-03-gamificacao-solo-sem-foto.md).

## Fontes

- <https://apps.apple.com/us/app/gymrats-fitness-challenge/id1453444814> (notas de versão)
- <https://help.gymrats.app/> (artigos de check-in, pontuação, grupos, times, verificação)
- <https://www.gymrats.app/features>
- <https://www.hevyapp.com/features/track-workouts/>
- <https://help.hevyapp.com/hc/en-us/articles/34896293707927>
