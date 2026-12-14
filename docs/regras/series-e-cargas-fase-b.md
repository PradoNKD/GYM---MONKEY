---
title: Séries e cargas — Fase B
type: regra
tags: [regra, treino, dados, backend, frontend]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Catálogo de exercícios que se monta sozinho (slug normalizado), séries com carga em gramas inteiros, null = peso do corpo, "última vez" para repetir, e gráfico de progressão por dia.
---

# Séries e cargas — Fase B

## A regra

### Catálogo que se monta sozinho

- **Não existe lista curada** de exercícios, nem no banco nem no código. A pessoa
  digita o nome; ele vira uma linha em `Exercise` e passa a ser sugestão para
  sempre (`GET /exercicios`, mais usados primeiro).
- O catálogo é **por pessoa**: único por `(userId, slug)`.
- `name` guarda como a pessoa escreveu (com acento e caixa); `slug` é o nome
  **normalizado** — sem acento, minúsculo, espaço colapsado — e é ele que decide
  se dois nomes são o mesmo exercício. Nome limitado a 60 caracteres.

### Séries

- `PUT /exercicios/treino/:sessionId` recebe `{ exercicio, series }`: a **lista
  inteira** de séries daquele exercício no treino, que **substitui** a anterior.
  Até 20 séries por exercício; reps de 1 a 200.
- `DELETE /exercicios/treino/:sessionId/:exerciseId` tira o exercício do treino.
- `GET /exercicios/treino/:sessionId` devolve o que foi registrado, agrupado por
  exercício.
- Funciona com o treino **aberto** — a seção aparece durante o treino, não só no
  check-out.
- **Fora da trava de correção**, como a [Fase A](registro-do-treino-fase-a.md):
  editar é livre e ilimitado.

### Carga

- **Peso em gramas, inteiro** (`weightG`), nunca float. Teto de sanidade de
  1.000 kg (`PESO_MAX_G`).
- **`null` = peso do corpo**, não zero. Série sem carga **fica fora do volume**.
- **Volume** = soma de reps × carga das séries com carga.
- No front, o campo é texto com `inputMode="decimal"` e aceita **vírgula**
  (`42,5`); vazio = peso do corpo; entrada inválida é distinguida de vazia.

### Última vez e progressão

- `GET /exercicios/:id/ultima-vez?ignorar=<sessionId>`: o último treino em que o
  exercício apareceu — base do botão "Repetir a última vez". `ignorar` exclui o
  treino em andamento, senão a sugestão viraria espelho assim que a primeira
  série de hoje fosse salva.
- Série nova **nasce com os valores da anterior**.
- `GET /exercicios/:id/progressao`: **um ponto por dia** com carga máxima,
  volume e número de séries, mais o **recorde de carga** (empate fica com a data
  **mais antiga**). Só conta série de sessão **contável** (`COMPLETED`).
- Gráfico com **uma** série (carga máxima); volume como número ao lado; detalhe
  abre no toque; tabela de números sempre disponível.

## Por quê

- **Catálogo sozinho:** lista fixa teria "meu exercício não está aqui"; texto
  livre solto fragmentaria o dado — "supino reto", "Supino Reto" e
  "supino  reto" virariam três linhas no gráfico. Escolher do próprio histórico
  dá liberdade na primeira vez e consistência da segunda em diante
  ([decisão](../decisoes/2026-09-16-catalogo-de-exercicios-que-se-monta-sozinho.md)).
- **Acento sai do slug:** ninguém digita "tríceps" com acento na academia, com a
  mão suada.
- **Slug em coluna própria:** a unicidade é garantida pelo banco, não pela boa
  vontade de quem escreve a query.
- **Gramas inteiros:** carga anda de 1,25 em 1,25 kg; 42.5 como float devolveria
  42.49999999 em algum lugar — provavelmente num recorde
  ([decisão](../decisoes/2026-09-16-peso-em-gramas-inteiro.md)).
- **`null` e não zero:** inventar um peso para o corpo seria pior que omitir.
- **PUT e não POST:** idempotente — repetir com sinal ruim na academia não
  duplica; mandar o estado final permite apagar a 3ª série sem rota própria.
- **Durante o treino:** ninguém lembra cinco exercícios com quatro séries de
  memória ao sair da academia; pedir no fim é o que faz abandonar diário de treino.
- **Repetir é a norma:** quase todo treino refaz o anterior com a mesma carga ou
  perto dela.
- **Vírgula:** com `type=number` o teclado do iOS não oferece vírgula, e
  `parseFloat("42,5")` devolve 42 — a fração sumiria em silêncio.
- **Um ponto por dia:** a meta já conta dias distintos, e duas sessões no mesmo
  dia são o mesmo treino partido em dois.
- **Uma linha só no gráfico:** duas escalas pediriam dois eixos, e "cruzou" vira
  artefato de onde cada eixo foi ancorado.

## Casos de borda

- Duas telas criando o mesmo nome ao mesmo tempo: a unicidade (`P2002`) decide e
  a perdedora lê a linha da vencedora.
- Bug real consertado na entrega: linhas de série chaveadas por índice faziam o
  campo mostrar a carga do vizinho ao remover a série do meio. Cada série tem id
  próprio enquanto se edita; há teste de regressão.
- Falha no catálogo **não derruba a tela**: o treino e o check-out seguem; o erro
  aparece só na seção.
- Se `ehContabil` mudar um dia, o filtro da progressão tem de mudar junto.
- Migration `20260916192857_registro_de_treino_fase_b`: puramente aditiva.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `backend/src/exercicios/exercicios.ts` | `normalizar`, `limparNome`, `kgParaGramas`, `volume`, `cargaMaxima`, `progressao`, `recorde`, limites (puro) |
| `backend/src/exercicios/exercicios.service.ts` | `acharOuCriar`, `salvarSeries`, `removerExercicio`, `doTreino`, `sugestoes`, `progressaoDe`, `ultimaVez` |
| `backend/src/exercicios/exercicios.controller.ts` | Rotas `/exercicios` |
| `backend/src/exercicios/dto/salvar-series.dto.ts` | Validação das séries |
| `backend/prisma/schema.prisma` | `Exercise`, `ExerciseSet` |
| `frontend/src/pesos.ts` | `lerPeso` (vírgula), formatação, volume |
| `frontend/src/RegistroDeSeries.tsx` | Container do registro na aba Treino |
| `frontend/src/SeriesDoTreino.tsx` | Editor de exercícios e séries |
| `frontend/src/GraficoProgressao.tsx`, `frontend/src/grafico.ts` | Gráfico de progressão |

## Relacionadas

- [Registro do treino — Fase A](registro-do-treino-fase-a.md)
- [Fases](../produto/fases.md) — a Fase 1 (rotinas) é construída sobre esta
- [Portão da Fase B](../decisoes/2026-09-16-portao-da-fase-b-vira-voce-quer.md)
