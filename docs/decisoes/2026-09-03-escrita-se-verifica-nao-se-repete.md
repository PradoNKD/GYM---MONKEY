---
title: Escrita se verifica, não se repete
type: decisao
tags: [frontend, treino]
status: vigente
date: 2026-09-03
created: 2026-12-03
updated: 2026-12-03
summary: Só leitura tem nova tentativa automática; quando o toggle falha, o app pergunta ao servidor como ficou em vez de repetir. A política de retry mora na tela, não na camada de api.
---

# Escrita se verifica, não se repete

## Contexto

Para o cold start deixar de parecer erro, as leituras ganharam nova tentativa
com espera crescente (`b5c3e06`). A pergunta era o que fazer com a escrita.

## Decisão

- Nova tentativa automática **só em leitura**, só em 502/503/504 e falha de
  transporte.
- Se o `POST /sessions/toggle` falha, o app consulta o estado e compara com o de
  antes (`toggleFoiAplicado`). Virou: confirma sem erro. Não virou: mostra o erro
  e oferece "Tentar de novo".
- A política de retry fica na tela (`rede.ts` + `PontoScreen`); a `api.ts` só
  classifica a falha (`ApiError` × `ErroDeRede`).

## Por quê

- Quando o toggle falha, não se sabe **onde** falhou: se foi a resposta que se
  perdeu, repetir **inverteria o estado** — finalizaria o treino que a própria
  chamada acabou de abrir, deixando uma sessão de 0 min.
- Mostrar erro quando o toque valeu "seria mentir", e faria a pessoa tocar de
  novo, desfazendo.
- O retry dentro da `api.ts` fez cada leitura insistir 27 s e estourou os testes
  — "sintoma de projeto errado, porque política de retry é decisão de
  experiência de uso, não de transporte".

## Alternativas consideradas

- Repetir a escrita como a leitura — inverte o estado.
- [Offline-first](2026-09-03-offline-first-descartado.md) — descartado no mesmo
  dia.

## Consequências

- A [Fase B](../regras/series-e-cargas-fase-b.md) usou `PUT` idempotente para
  séries exatamente para repetir com segurança.
- Se um dia houver mais escritas não idempotentes, cada uma precisa de
  verificação própria.

## Relacionadas

- [Cold start e falha de rede](../regras/cold-start-e-falha-de-rede.md)
- [Janela de retentativa medida](2026-09-10-janela-de-retentativa-medida.md)
