---
title: Identidade visual do APEX
type: decisao
tags: [produto, frontend]
status: vigente
date: 2026-12-14
created: 2026-12-14
updated: 2026-12-14
summary: O app passa a se chamar APEX, com um lobo geométrico prata e ciano em vetor, o ciano como cor de destaque nos dois temas, slogan em português e o endereço do site mantido.
---

# Identidade visual do APEX

## Contexto

A [decisão do APEX](2026-12-14-apex-xp-niveis-e-ranking.md) trocou a marca de
GYM MONKEY para APEX (mascote lobo futurista, base escura, destaque em azul
elétrico) e a [ordem da reestruturação](2026-12-14-ordem-da-reestruturacao-apex.md)
pôs a troca como etapa 2. Faltava fechar como isso chega ao app. O dono mandou
uma imagem de referência do lobo: prata geométrico, olhos e contorno ciano,
fundo escuro. A imagem chegou só na conversa, pequena (uns 490×425) e com as
orelhas cortadas.

## Decisão

Fechado com o dono em 2026-12-14:

| Tema | Decisão |
|---|---|
| Nome | **APEX** no título, no manifesto do PWA, no cabeçalho, na tela de entrada e na dica de instalação |
| Mascote | **Lobo geométrico redesenhado em vetor** (`frontend/public/favicon.svg`) a partir da referência do dono, com as orelhas inteiras. Todos os ícones PNG saem dele (`npm run gerar-icones`) |
| Cor de destaque | **O ciano do lobo**, não um azul puro. Escuro: `#22d3ee`, com texto quase preto (`#03141a`) nos botões. Claro: `#0e7490`, com texto branco. Todos passam de 4,5:1 de contraste (o coral antigo dava 3,3:1 no botão) |
| Temas | **Os dois continuam.** O escuro vira a cara do APEX (fundo grafite azulado `#0b0f14`); o claro fica para quem treina no sol. A tela de entrada é sempre escura, com o lobo grande |
| Slogan | **Em português**: "Seus limites são o seu próximo desafio.", na tela de entrada |
| Endereço | **Mantido** (`pradonkd.github.io/GYM---MONKEY/`). Renomear o repositório mudaria o endereço e obrigaria todo mundo a reinstalar o app |
| Fonte | Anton continua nos títulos |

O que **não** muda, de propósito: as chaves do navegador continuam
`gym-monkey.*` (sessão, tema, dica de instalação). Trocá-las deslogaria todo
mundo e apagaria a escolha de tema.

## Alternativas consideradas

- **Usar a imagem do dono direto**: pequena para o ícone de 512, com as
  orelhas cortadas e ilegível no favicon de 32. O vetor fica nítido em
  qualquer tamanho e pode ser trocado por uma ilustração depois (é só regerar
  os PNG).
- **Azul elétrico puro nos botões**: ficaria diferente do lobo, que é ciano.
- **Só tema escuro**: mais fiel à marca, mas tiraria a opção de quem prefere
  claro.
- **Slogan em inglês** (*Your Limits Are Your Next Challenge.*): o app
  continua em português.
- **Renomear o repositório**: fica para quando fizer falta.

## Consequências

- Os botões principais ganharam o token `--marca-texto` (o branco fixo não se
  lia sobre o ciano do tema escuro).
- A barra de status do celular fica ciano escuro no tema claro e grafite no
  escuro.
- O `README.md` da raiz ainda diz GYM MONKEY e NestJS; ele muda inteiro na
  faxina do Nest.
- Ver [frontend](../arquitetura/frontend.md) (PWA e ícones) e
  [TESTE MOBILE](../TESTE-MOBILE.md) (splash do Android).

## Relacionadas

- [APEX — marca, XP, níveis e ranking](2026-12-14-apex-xp-niveis-e-ranking.md)
- [Ordem da reestruturação para o APEX](2026-12-14-ordem-da-reestruturacao-apex.md)
- [Visão](../produto/visao.md)
- [Diário de 2026-12-14](../diario/2026-12-14.md)
