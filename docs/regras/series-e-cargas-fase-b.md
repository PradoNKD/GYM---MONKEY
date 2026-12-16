---
title: Séries e cargas — Fase B
type: regra
tags: [regra, treino, dados, backend, frontend]
status: estavel
created: 2026-12-03
updated: 2026-12-16
summary: Catálogo de exercícios que se monta sozinho (slug normalizado), séries com tipo, ✓ e carga em gramas inteiros, null = peso do corpo, coluna ANTERIOR e "última vez" para repetir, e gráfico de progressão por dia.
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

### Tipo de série e ✓ (Fase 1, desde 2026-12-16)

- Cada série tem **tipo** (`kind`): `AQUECIMENTO`, `NORMAL`, `DROP` ou `FALHA`,
  com `NORMAL` como padrão. Na tela, o selo da série mostra a letra do tipo (A,
  D, F) ou o número da série normal, contando só as normais; um toque no selo
  troca o tipo.
- Cada série tem **✓ de feita** (`done`). Com o treino **aberto**, a série nova
  nasce sem ✓, e marcar ✓ salva a lista na hora, sem fechar o editor. Mexer numa
  série já marcada (carga, repetições, tipo, remover) também salva na hora; a
  série sem ✓ só vai no próximo salvar. Com alguma série marcada, o botão
  "Repetir" some: ele trocaria a lista inteira por séries sem ✓.
- Depois do check-out não há ✓ na tela. O servidor grava como feita a série que
  chega sem marcação, e **não grava** a que chega marcada como não feita: é a
  gravação atrasada de um ✓, que saiu antes do check-out e chegou depois, e
  gravá-la traria de volta a série que o finalizar acabou de descartar.
- **Editor aberto no check-out.** O editor continua na tela quando o treino
  fecha; só a coluna ✓ some.
  - A série sem ✓ que **o servidor já conhecia** sai do editor nesse momento. Ela
    veio do servidor ou foi junto na gravação de um ✓. Entrou no aviso, e o
    finalizar acabou de apagá-la. Se ficasse, o "Salvar" a traria de volta como
    feita, desfazendo o descarte que a pessoa confirmou.
  - A série que **nunca saiu da tela** fica, e o "Salvar" a manda como feita,
    que é o que a tela mostra: é o caminho de quem digita tudo e salva no fim.
    Vale também para a série acrescentada depois do último ✓ e para o que veio
    do "Repetir".
- **Série que conta** (`serieQueConta`) = feita e não de aquecimento. Só ela
  entra em progressão, recorde e, depois, no XP.
- **Ao finalizar o treino**, e também no fechamento automático de treino
  esquecido, as séries sem ✓ são **apagadas**, na mesma transação que fecha a
  sessão. A tela avisa antes ("3 séries estão sem ✓ e serão descartadas ao
  finalizar"), com **Voltar** como primeira opção.
- `tipo` e `feita` são **opcionais** no PUT: a tela antiga, em cache no
  celular, continua salvando (`NORMAL` e feita).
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
  exercício apareceu — base do botão "Repetir a última vez" e da coluna
  **ANTERIOR**. `ignorar` exclui o treino em andamento, senão a sugestão viraria
  espelho assim que a primeira série de hoje fosse salva. Só olha série **feita**,
  e devolve o tipo de cada uma.
- A coluna **ANTERIOR** mostra, na mesma linha, a série daquela posição da
  última vez ("40 × 10", ou "corpo × 12"); um toque copia carga e repetições.
- Série nova **nasce com os valores da anterior**, sempre como `NORMAL`.
- O **resumo** do exercício na lista ignora o aquecimento (ele não diz a carga do
  dia) e, com o treino aberto, conta as séries sem ✓.
- `GET /exercicios/:id/progressao`: **um ponto por dia** com carga máxima,
  volume e número de séries, mais o **recorde de carga** (empate fica com a data
  **mais antiga**). Só conta série de sessão **contável** (`COMPLETED`) e que
  conta (`serieQueConta`).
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
- **✓ que salva na hora:** é o gesto de "terminei esta série". Se precisasse de
  "Salvar" depois, a série marcada e não salva sumiria ao finalizar.
- **Série sem ✓ apagada, e não guardada como planejada:** guardada, ela inflaria
  volume, recorde e XP, ou exigiria filtrar `done` em toda leitura para sempre
  ([plano da Fase 1](../decisoes/2026-12-16-plano-da-fase-1.md)).
- **`done` com padrão `true`:** toda série gravada antes da Fase 1 foi feita.

## Casos de borda

- Duas telas criando o mesmo nome ao mesmo tempo: a unicidade do banco (erro
  `23505`, em `ehConflito`) decide e a perdedora lê a linha da vencedora.
- Três toques rápidos no ✓ não viram três gravações em paralelo: o container
  tem uma **fila**, uma gravação por vez, e cada exercício guarda só a lista mais
  nova. A resposta que chega por último não desfaz um toque mais recente.
- ✓ com outra série do exercício sem repetição: o servidor recusaria a lista
  inteira, então o ✓ fica marcado na tela e vai no próximo salvar.
- Tocar ✓ e logo em seguida "Finalizar": os dois podem chegar juntos. O PUT
  lê se o treino está aberto **dentro** da transação, com a linha do treino
  travada (`for update`). Um finalizar ao mesmo tempo espera o PUT terminar (e
  então descarta as séries sem ✓ que ele gravou), ou termina antes e o PUT já
  vê o treino fechado e deixa de fora as séries sem ✓. Nunca sobra série sem ✓
  em treino fechado.
- A mesma trava faz dois PUTs do mesmo treino (duas abas, dois aparelhos)
  esperarem um pelo outro. Antes, cada um apagava sem ver o outro, e os dois
  inseriam: as séries duplicavam.
- O aviso de "séries sem ✓" conta o que está no servidor. Com a gravação de um
  ✓ ainda a caminho, ele inclui a série recém-marcada; quando a gravação volta e
  a conta zera, o aviso fecha de vez e só volta com um novo toque em
  "Finalizar". O botão "Finalizar" não espera a gravação,
  porque as chamadas não têm tempo-limite e, com sinal ruim, ele ficaria
  travado; a trava no banco já garante o resultado.
- Bug real consertado na entrega: linhas de série chaveadas por índice faziam o
  campo mostrar a carga do vizinho ao remover a série do meio. Cada série tem id
  próprio enquanto se edita; há teste de regressão.
- Falha no catálogo **não derruba a tela**: o treino e o check-out seguem; o erro
  aparece só na seção.
- Se `ehContabil` mudar um dia, o filtro da progressão tem de mudar junto.
- Migration `20260916192857_registro_de_treino_fase_b`: puramente aditiva.
- Migration `20261216120000_series_tipo_e_feita` (Fase 1): também aditiva,
  com padrões que valem para o histórico e para a tela antiga.

## Onde mora no código

| Arquivo | Papel |
|---|---|
| `supabase/functions/_shared/regras/exercicios.ts` | `normalizar`, `limparNome`, `kgParaGramas`, `volume`, `cargaMaxima`, `serieQueConta`, `progressao`, `recorde`, limites (puro) |
| `supabase/functions/api/servicos/exercicios.ts` | `acharOuCriar`, `salvarSeries`, `removerExercicio`, `doTreino`, `sugestoes`, `progressaoDe`, `ultimaVez` |
| `supabase/functions/api/servicos/sessoes.ts` | `fechar` e `fecharAbandonadas` descartam a série sem ✓ |
| `supabase/functions/api/app.ts` | Rotas `/exercicios` e validação das séries |
| `supabase/functions/_shared/db/schema.ts` | `Exercise`, `ExerciseSet`, enum `SetKind` |
| `frontend/src/pesos.ts` | `lerPeso` (vírgula), formatação, volume |
| `frontend/src/series.ts` | Selo da série, texto da ANTERIOR, resumo do exercício (puro) |
| `frontend/src/RegistroDeSeries.tsx` | Container do registro na aba Treino, com a fila de gravação |
| `frontend/src/SeriesDoTreino.tsx` | Editor de exercícios e séries |
| `frontend/src/TreinoScreen.tsx` | Aviso antes de finalizar com série sem ✓ |
| `frontend/src/GraficoProgressao.tsx`, `frontend/src/grafico.ts` | Gráfico de progressão |

## Relacionadas

- [Registro do treino — Fase A](registro-do-treino-fase-a.md)
- [Fases](../produto/fases.md) — a Fase 1 (rotinas) é construída sobre esta
- [Portão da Fase B](../decisoes/2026-09-16-portao-da-fase-b-vira-voce-quer.md)
- [Plano da Fase 1](../decisoes/2026-12-16-plano-da-fase-1.md)
