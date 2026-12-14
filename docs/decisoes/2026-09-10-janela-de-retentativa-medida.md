---
title: Janela de nova tentativa de 90 s, medida
type: decisao
tags: [frontend, infra]
status: vigente
date: 2026-09-10
created: 2026-12-03
updated: 2026-12-03
summary: A janela de nova tentativa foi de 27 s para 90 s depois de medir 73 s de cold start; número de fornecedor entra no código como suposição, não como fato.
---

# Janela de nova tentativa de 90 s, medida

## Contexto

Em 2026-09-03 a nova tentativa somava 27 s, calibrada pelos "30 a 60 segundos"
que a documentação do Render promete — e o teste que a guardava exigia 25 s,
repetindo o mesmo número e passando verde. O documento chegou a registrar o cold
start como "tratado". Não estava.

## Decisão

Medido em 2026-09-10, com o serviço dormindo havia 7 dias: **73,1 s** até o
primeiro byte (0,86 s acordado). A janela foi para **90 s**
(`ATRASOS_PADRAO` em `frontend/src/rede.ts`) e o teste passou a exigir os 73 s
medidos. Commit `4b2803e`; o registro errado foi corrigido em `aa9955c`.

## Por quê

O app desistia aos 27 s — errava justamente no caso que a nova tentativa existe
para resolver. 90 s dão margem sobre os 73 medidos sem esticar demais a espera de
quem tem um problema de verdade.

**A lição registrada é geral:** número que vem de documentação de fornecedor
entra no código como **suposição, não como fato**. Medir custou um
`curl -w '%{time_starttransfer}'`. E registro errado sobre algo "resolvido" é
pior que registro nenhum, porque impede alguém de olhar de novo.

## Alternativas consideradas

Só esticar a janela troca erro por espera longa; por isso veio junto um ping para
manter o servidor acordado — que [não funcionou](2026-09-16-ping-do-github-actions-removido.md).

## Consequências

- A janela fica mesmo com o monitor externo: é a rede de segurança.
- Em 2026-12-03 o cold start medido foi 77,7 s — ainda dentro dos 90 s. Se subir,
  o número certo é o medido.

## Relacionadas

- [Cold start e falha de rede](../regras/cold-start-e-falha-de-rede.md)
- [Stack gratuita](2026-08-18-stack-gratuita-pages-render-neon.md)
