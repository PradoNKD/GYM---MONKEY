---
title: APEX — marca, XP, níveis e ranking
type: decisao
tags: [produto, gamificacao, streak, lgpd]
status: vigente
date: 2026-12-14
created: 2026-12-14
updated: 2026-12-14
summary: O app vira APEX, um RPG de treino em português, com XP por treino e progresso, níveis crescentes e ranking mensal aberto por dias ativos e missões, com títulos por posição.
---

# APEX — marca, XP, níveis e ranking

## Contexto

Depois do corte para o Supabase, o dono quer transformar a estrutura atual num
produto de verdade. O conceito chegou num banco de ideias (*APEX Fitness RPG*,
2026-12-14): marca APEX, mascote lobo futurista, visual dark com azul elétrico,
XP, níveis, conquistas, missões, ranking, recordes, sequência e recompensas.
Parte dele contrariava a [gamificação solo](2026-12-03-gamificacao-solo-sem-foto.md)
e a [restrição 1](../produto/restricoes-permanentes.md); as regras abaixo foram
fechadas com o dono na mesma data.

## Decisão

### Marca e idioma

- **A marca troca de GYM MONKEY para APEX** (slogan *Your Limits Are Your Next
  Challenge.*, mascote lobo futurista, base preto/grafite, destaque em azul
  elétrico para XP, progresso e ação; tom direto e desafiador).
- **O app continua em português.** O inglês era só uma ideia.
- Como isso chegou ao app (lobo, ciano no lugar do azul elétrico, slogan em
  português): [identidade visual](2026-12-14-identidade-visual-apex.md).

### XP

| Ação | XP | Regra |
|---|---|---|
| Concluir o treino | 100 | no máximo 1 treino contável por dia (regra de hoje) |
| Série de trabalho concluída | 10 | aquecimento não conta; teto por treino (ex.: 25 séries) |
| Progresso num exercício | 50 | uma vez por exercício por treino, contra a melhor série da última vez que ele foi feito; vale mais carga **ou** mais repetições (1RM estimado) |
| Recorde pessoal | 150 | maior carga ou maior 1RM estimado de todos os tempos; substitui os 50 do progresso |
| Meta da semana batida | bônus | valor a definir |

Os números são ponto de partida, para ajustar com uso real. O XP premia
consistência e evolução, nunca volume excessivo nem treino sem descanso.

### Níveis

- Nível 1 → 2 pede **1.000 XP**; cada nível seguinte pede **500 XP a mais** que o
  anterior (1.500, 2.000, ...). Acumulado: nível 5 = 7.000, nível 10 = 27.000,
  nível 20 = 104.500, nível 30 = 232.000.
- Estimativa para 4 treinos por semana (~350 XP por treino): nível 2 em uma
  semana, nível 10 em uns 4 meses, nível 20 em mais de um ano.
- O nível é pessoal, nunca zera e não entra no ranking.

### Ranking

- **Todos os usuários do grupo** (o app continua fechado, com aprovação do
  supervisor), em **temporada mensal** que zera no dia 1.
- **Pontos de ranking = dias ativos + missões concluídas**, com peso (ex.: dia
  ativo = 10, missão = 5). Dia ativo já é no máximo 1 treino por dia. **O XP não
  entra**: carga é digitada pela própria pessoa, e quem inflar carga sobe de
  nível, mas não passa ninguém no ranking.
- Aparece quem teve **pelo menos 1 dia ativo no mês**, em ordem; quem não
  treinou nada não aparece (não existe a linha "0 dias").
- Cada pessoa aparece com um **apelido** escolhido por ela, nunca com o nome do
  cadastro nem o e-mail, e pode sair do ranking nas configurações.
- **Títulos** (o do fim do mês fica guardado no perfil, ex.: "Final Boss de
  dezembro/2026"):

| Posição | Título |
|---|---|
| 1º | Final Boss |
| 2º | Dinossauro |
| 3º | Tubarão |
| 4º | Águia |
| 5º ao 7º | Hunter |
| 8º ao 10º | Rookie |
| 11º em diante | Rookie se teve pelo menos 12 dias ativos no mês; senão, Frango |

### Ordem

Fase 1 (rotinas, tipos de série, coluna anterior, recordes) vem antes: é a
matéria-prima do XP. Depois: XP e níveis → missões → ranking e títulos. A troca
de marca pode andar em paralelo.

## Alternativas consideradas

- **XP por série, dobrado quando a série é mais pesada que a anterior** (ideia
  inicial): premiaria volume (mais séries, mais XP) e puniria o treino normal,
  em que a carga cai ao longo das séries por cansaço.
- **Ranking por XP total**: o mais fácil de trapacear, por depender de carga
  digitada.
- **Títulos de Hunter e Rookie só por posição**: com poucos usuários quase todo
  mundo seria Hunter; com muitos, quase todo mundo Rookie.
- **Mostrar também quem teve 0 dias**: descartado pela restrição 1.

## Consequências

- Substitui a [gamificação solo](2026-12-03-gamificacao-solo-sem-foto.md) no
  que diz respeito a ranking. **Continua valendo**: sem foto (restrição 3), sem
  feed, chat ou grupo.
- A [restrição 1](../produto/restricoes-permanentes.md) passa a ser: nunca
  mostrar quem não treinou e nunca expor o nome real.
- A troca de marca muda ícone, manifesto do PWA, título e, se o repositório for
  renomeado, o endereço do Pages (que é o nome do repositório).
- **Continua grupo fechado** (decisão do dono, 2026-12-14): o
  [app pessoal, não produto](2026-09-16-app-pessoal-nao-produto.md) segue
  valendo. "Todos os usuários" do ranking são os do grupo, com cadastro
  aprovado pelo supervisor. Se o APEX um dia virar app aberto, será um projeto
  novo, que revê cadastro, aprovação, termos de uso e LGPD. Até lá, nenhum
  trabalho extra de LGPD; as restrições que já existem (sem foto, sem dado
  clínico) continuam como estão.
- Em aberto: sequência (dias ou semanas), o que são as recompensas, o que o
  nível dá, missões concretas e valor do bônus da meta.

## Relacionadas

- [Fases do produto](../produto/fases.md)
- [Restrições permanentes](../produto/restricoes-permanentes.md)
- [Gamificação solo e sem foto](2026-12-03-gamificacao-solo-sem-foto.md)
- [Diário de 2026-12-14](../diario/2026-12-14.md)
