---
title: Cold start e falha de rede no front
type: regra
tags: [regra, frontend, infra]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Leitura insiste por até ~90 s em 502/503/504 e falha de transporte, avisando aos 4 s; escrita não se repete, se verifica; mensagens de falha na ordem certa.
---

# Cold start e falha de rede no front

## A regra

### Leitura: nova tentativa com espera crescente

- `comRetentativa` repete a leitura com esperas de
  1, 2, 4, 8, 15, 20, 20 e 20 s (`ATRASOS_PADRAO`, soma **90 s**).
- Só insiste em **502, 503, 504** e **falha de transporte** (`ErroDeRede`).
  **4xx fica fora** (e 500 também).
- Se o aparelho **sabe** que está offline (`navigator.onLine === false`),
  desiste na hora.
- Passados **4 s** (`AVISO_DEMORA_MS`), a tela avisa que o servidor está
  acordando — em cor **neutra**.
- A política mora na tela, não em `api.ts`: a camada de api só **classifica** a
  falha (`ApiError` com status, ou `ErroDeRede`).

### Escrita: não se repete, se verifica

- Se o `POST /sessions/toggle` falha, o app **pergunta ao servidor como ficou**
  e compara com o estado de antes (`toggleFoiAplicado`). Se o treino virou, o
  toque valeu: confirma e **não** mostra erro. Se não virou, mostra o erro.
- "Tentar de novo" só aparece quando repetir pode mudar algo (`ehRetentavel`) —
  nunca no cooldown.

### Mensagem de falha na leitura (`mensagemDeFalhaNaLeitura`)

Na ordem: **offline** primeiro; depois **transporte/proxy**; por último o texto
do erro — **só se veio de `ApiError`**.

### Estado na tela

- O erro é limpo **ao começar** cada carregamento, não só ao terminar.
- A pílula "Fora do treino" some quando não há dado **nenhum**; se uma leitura
  anterior deu certo, o que está na tela é fato, só velho.
- O botão principal fica desligado enquanto o app não sabe se há treino aberto.

## Por quê

- O backend roda no plano free do Render: dorme após ~15 min e acorda devagar.
  Isso acontece com sinal ótimo, todo dia, e fazia a primeira abertura do dia
  mostrar erro na porta da academia.
- **90 s vieram de medição.** A primeira janela somava 27 s, calibrada pelos
  "30 a 60 s" da documentação do Render — e o teste que a guardava repetia o
  número errado. Medido em 2026-09-10: **73,1 s** até o primeiro byte
  ([decisão](../decisoes/2026-09-10-janela-de-retentativa-medida.md)). Em
  2026-12-03, 77,7 s.
- **4xx fora:** é veredito pensado ("senha errada", "espere o cooldown");
  insistir não muda nada e gasta cota de rate limit.
- **Offline desiste rápido:** esperar 30 s para ler "sem internet" é fazer a
  pessoa aguardar a única coisa que ela precisava saber logo. `onLine` só é
  confiável no negativo.
- **Cor neutra:** vermelho ensinaria a desconfiar do app justamente quando ele
  está funcionando.
- **Escrita verificada:** repetir o toggle quando foi a **resposta** que se
  perdeu inverteria o estado — finalizaria o treino que a primeira chamada
  acabou de abrir ([decisão](../decisoes/2026-09-03-escrita-se-verifica-nao-se-repete.md)).
- **Mensagem só de `ApiError`:** a mensagem de um `Error` comum é recado de
  programador ("Failed to fetch"), não informação para quem está na academia. O
  rótulo antigo, "Erro inesperado ao falar com o servidor", era alcançado por
  acidente (o 502 do proxy vem em HTML).

Quatro das seis correções de 2026-09-03 saíram do **teste no iPhone real**, não
da suíte: ela verifica o que a tela diz, não como as frases se combinam nem como
as caixas se encostam.

## Casos de borda

- O [monitor externo](../decisoes/2026-09-16-ping-do-github-actions-removido.md)
  reduz o cold start, mas a janela de 90 s **fica**: é a rede de segurança quando
  ele falhar.
- Na [Fase 0](../produto/fases.md) o cold start de 70+ s deve sumir; a janela
  continua útil para falha de transporte.
- Offline-first (fila de sync) foi [descartado](../decisoes/2026-09-03-offline-first-descartado.md):
  esta regra é o que cobre a dor real.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `frontend/src/rede.ts` | `comRetentativa`, `ehRetentavel`, `ErroDeRede`, `ATRASOS_PADRAO`, `AVISO_DEMORA_MS` |
| `frontend/src/calculos.ts` | `toggleFoiAplicado`, `mensagemDeFalhaNaLeitura` |
| `frontend/src/api.ts` | Classifica a falha; 401 com token → sessão expirada |
| `frontend/src/PontoScreen.tsx` | Container que carrega os dados e aplica a política |
| `frontend/src/rede.test.ts` | Exige que a janela cubra os 73 s medidos |

## Relacionadas

- [Autenticação e aprovação](autenticacao-e-aprovacao.md) — o tratamento do 401
- [Deploy atual](../arquitetura/deploy-atual.md)
- [MANTER ACORDADO](../MANTER-ACORDADO.md)
