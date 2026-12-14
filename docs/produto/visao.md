---
title: Visão do produto
type: nota
tags: [produto]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: O que o Gym Monkey é — app pessoal de registro de treino, não produto — e o filtro que decide o que entra.
---

# Visão do produto

## O que é

Um **PWA de registro de treino** para uso pessoal: um botão de check-in e
check-out, meta semanal com streak de semanas, conquistas, mapa do ano e, desde
a Fase B, séries e cargas com gráfico de progressão. Frontend React no GitHub
Pages, backend NestJS no Render, Postgres no Neon — em migração para o Supabase
(ver [fases](fases.md)).

Nasceu como protótipo de check-in/check-out em 2026-07-23 e ganhou identidade
visual inspirada no GymRats em 2026-08-10. A trajetória completa está no
[histórico de versões](historico-de-versoes.md).

## Para quem

**O dono do produto e um grupo pequeno de convidados**, com acesso liberado pelo
supervisor (ver [autenticação e aprovação](../regras/autenticacao-e-aprovacao.md)).
Em 2026-09-02 o app estava completo até a v1.1 e seguia com **um usuário real**.

## App pessoal, não produto (desde 2026-09-16)

O roadmap original supunha versões saindo em ordem e usuários se acumulando no
caminho, e deixava a "ambição" (pessoal, portfólio ou SaaS) para ser decidida na
v1.3. A realidade antecipou a decisão: a v1.2 (supervisor) ficou sem ninguém
para servir. O dono decidiu que isto é **app pessoal mais um grupo pequeno de
acesso liberado**, e cancelou v1.2 e v1.3 — apagadas, não adiadas. Detalhes em
[app pessoal, não produto](../decisoes/2026-09-16-app-pessoal-nao-produto.md).

### O filtro

> **"Eu ou alguém que eu convidei usaria isso nesta semana?"**

Toda proposta passa por ele antes de virar código. É respondível hoje, ao
contrário de "isso ajudaria um grupo de academia genérico?".

**O que se perde, dito em voz alta:** o grupo como mecanismo de constância. O
suporte ao hábito vem inteiro de streak, meta e conquistas — e, no plano novo,
de pontos e desafios pessoais
([gamificação solo](../decisoes/2026-12-03-gamificacao-solo-sem-foto.md)).

## Princípios que se repetem no código

- **O servidor decide o que conta.** Horários nascem no servidor; streak, meta e
  conquistas são calculados lá ([sessão de treino](../regras/sessao-de-treino.md)).
- **Nada pune, nada envergonha.** Ausência no mapa é fundo neutro, recomeço não
  tem mensagem de culpa, o que falta aparece como progresso
  ([conquistas](../regras/conquistas.md), [mapa do ano](../regras/mapa-do-ano.md)).
- **Descanso não é falha.** O contador principal é a semana, não o dia
  ([meta semanal](../regras/meta-semanal-e-streak.md)).
- **Anotar é livre; horário é controlado.** Registro e séries ficam fora da
  trava de correção ([correção auditada](../regras/correcao-auditada.md)).
- **Número de fornecedor é suposição, não fato** — mede-se antes
  ([janela de 90 s](../decisoes/2026-09-10-janela-de-retentativa-medida.md)).

## Pendência de nome

"Registro de ponto" ainda aparece no `README.md` da raiz, no modelo `TimeEntry`
e na descrição do `backend/package.json`. No app, o nome virou **APEX** em
2026-12-14 ([identidade visual](../decisoes/2026-12-14-identidade-visual-apex.md));
o README da raiz fica para a faxina do Nest, quando ele muda inteiro. A [restrição 2](restricoes-permanentes.md)
manda tirar "ponto" de todo texto visível; a troca foi registrada como barata
hoje e mais cara a cada versão, mas não foi feita.

## Relacionadas

- [Restrições permanentes](restricoes-permanentes.md)
- [Fases](fases.md)
- [Armadilhas descartadas](armadilhas-descartadas.md)
