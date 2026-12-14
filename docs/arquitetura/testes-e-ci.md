---
title: Testes e CI
type: nota
tags: [arquitetura, testes]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: Suítes da função api (Deno contra Postgres), do backend Nest aposentado e do frontend (Vitest), como rodar, os jobs do CI, o Dependabot e a prática de mutação plantada à mão.
---

# Testes e CI

## Função `api` (Deno) — o que está em produção

```bash
cd supabase/functions/api
deno task test      # ../_shared/ (regras puras e schema) + . (app e e2e)
```

- **36 suítes, 381 passos** em 2026-12-14 (Deno 2.9.8, Postgres 17 local).
- `teste/banco.ts` apaga e recria o banco de `TEST_DATABASE_URL` (padrão
  `gym_monkey_fn_test` no Postgres portátil), roda `teste/auth-falso.sql` e as
  migrations de `supabase/migrations` em ordem. O schema testado é o mesmo do
  Supabase. Recusa apagar banco sem `test` no nome.
- O Postgres local precisa estar **pronto**: logo depois de um desligamento
  ruim ele passa uns 40 s em recuperação e os e2e falham com *the database
  system is starting up*. Esperar e rodar de novo.

As seções sobre o backend Nest abaixo são histórico: ele saiu do CI em
2026-12-14 e será apagado.

## Contagem em 2026-12-03

| Suíte | Testes |
|---|---|
| Backend — unitários | **172** |
| Backend — e2e | **218** |
| Frontend | **431** |

Verificado no Node 24 em 2026-12-03 ([ambiente local](ambiente-local.md)). O
`README.md` da raiz ainda fala em 216 testes — desatualizado.

## Backend (Jest)

```bash
cd backend
npm test            # unitários: src/**/*.spec.ts
npm run test:e2e    # e2e: test/*.e2e-spec.ts, --runInBand
```

- **Unitários** cobrem sobretudo os módulos puros (`semanas`, `conquistas`,
  `regras`, `tempo`, `mapa`, `registro`, `exercicios`, `versao`,
  `env.validation`) e services com Prisma mockado.
- **E2E**: HTTP real (Supertest) contra um Postgres de teste isolado. O
  `pretest:e2e` (`test/setup-e2e-db.js`) aplica as migrations no banco de
  teste; `test/jest-e2e.setup.js` define `DATABASE_URL` e um `JWT_SECRET` de
  teste. A URL vem de `TEST_DATABASE_URL`, com padrão local em
  `test/test-db-url.js` (`gym_monkey_test`). Os testes usam e-mails únicos por
  execução, então não dependem de banco zerado.
- Arquivos e2e: `auth`, `backfill`, `boot-guard`, `conquistas`, `exercicios`,
  `health`, `reverter-correcao`, `schema-sessoes`, `semanas`, `sessions-api`,
  `sessions`, `throttle`, `time-entries`, `users`.

## Frontend (Vitest + Testing Library)

```bash
cd frontend
npm test            # vitest run
npm run test:watch
npm run test:ui
```

- Ambiente `jsdom`, `css: false`, setup em `src/test/setup.ts`.
- `test/tipografia.test.ts` é a **guarda de tipografia**: reprova valor cru de
  tamanho, peso, espaçamento e família, exige `--txt-campo` em campo de
  formulário e o reset da `.dica-caixa`.
- No **Node 25+** os testes do front falham (o `localStorage` nativo atropela o
  do jsdom) — ver [ambiente local](ambiente-local.md).

## CI — `.github/workflows/ci.yml`

**Desde 2026-12-14** ([decisão](../decisoes/2026-12-14-ordem-da-reestruturacao-apex.md)):

| Job | Passos |
|---|---|
| **funcao-api** | Deno 2.9.8 → `deno install --frozen` → `deno lint ../_shared/ .` → `deno check --frozen index.ts` → `deno task test`, com serviço `postgres:17` (mesmo major do Supabase) |
| **frontend** | Node 24 → `npm ci` → `npm run lint` (oxlint) → `npm test` → `npm run build` |

O `index.ts` é checado à parte porque nenhum teste o importa. `--frozen` faz o
CI falhar se o `deno.lock` não bater com o `deno.json`.

Antes de 2026-12-14 era assim (o job `backend` testava o Nest, e nada testava a
função):

Em push e pull request na `main`; `concurrency` cancela execução antiga do mesmo
ref; `permissions: contents: read`.

| Job | Passos |
|---|---|
| **backend** | Node 24 → `npm ci` → `npx prisma generate` → `npx tsc --noEmit` → `npm test` → `npm run test:e2e`, com serviço `postgres:18` (mesmo major do Neon) |
| **frontend** | Node 24 → `npm ci` → `npm run lint` (oxlint) → `npm test` → `npm run build` |

O build do front roda **por último** porque também checa tipos (`tsc -b`): já
aconteceu de os testes passarem e o build falhar.

**Lição de 2026-08-28:** conferir com **o comando do CI**, não com um parecido.
`npx tsc --noEmit` local não pegou um erro em arquivo de teste que o `tsc -b` do
build pegou, e o Pages ficou no bundle antigo.

**`cancel-in-progress`:** mergear dois PRs em sequência cancela o CI do primeiro.
Em bump de action, esperar o run fechar antes do próximo merge.

## Revisão de PR

Desde 2026-12-14 todo PR passa pelo agente `revisor-de-pr`
(`.claude/agents/revisor-de-pr.md`) antes do pedido de merge; a regra está no
`CLAUDE.md` da raiz ([decisão](../decisoes/2026-12-14-revisor-de-pr-antes-do-merge.md)).
Ele usa o resultado do CI do PR e só roda teste local quando o CI não cobre.

## Actions pinadas e Dependabot

Todas as `uses:` estão pinadas por **SHA de 40 caracteres** com a versão em
comentário ([decisão](../decisoes/2026-08-31-actions-pinadas-por-sha.md)).
`.github/dependabot.yml` atualiza mensalmente as actions e as dependências do
`frontend/` (o `backend/` saiu em 2026-12-14; a função fixa versões no
`deno.json` e no `deno.lock`), com grupo próprio para `react`/`@types/react` —
**pacote que sobe de major junto precisa viver no mesmo grupo** (a regra nasceu
quando a primeira versão partiu o NestJS 12 em dois PRs que se anulavam).

Como nada avisa sobre as dependências da função (`hono`, `drizzle-orm`,
`postgres` e `jose`, que confere o token), a rotina é mensal e à mão: em
`supabase/functions/api`, `deno outdated`, e subir o que for correção, num PR
com o CI verde. Em 2026-12-14 o `jose` estava em 6.0.11 com a 6.3.1 lançada.

## Mutação plantada à mão

Não há ferramenta de mutation testing (nenhum Stryker). A prática registrada é
**plantar o bug à mão** e conferir que algum teste morre — e ela achou repetidas
vezes testes que passavam pelo motivo errado:

- teste de "treino em andamento não oferece registro" passava por estar na aba
  errada;
- dava para apagar a leitura do hash na abertura (quebrar o router) com a suíte
  verde;
- atribuir `window.location.hash` no teste enfileira um `hashchange` que chega
  depois da montagem — trocado por `history.replaceState`;
- a guarda de tipografia importava o CSS com `?raw` dentro de `src/` e passava
  **vazia** (`css: false`);
- comparar `exp` em milissegundos em vez de segundos expulsaria todo mundo;
- testes usavam `ApiError` sem status e `TypeError("Failed to fetch")`, coisas
  que a `api.ts` nunca produz.

E onde a suíte é cega: ela verifica o que a tela **diz**, não como as frases se
combinam nem como as caixas se encostam — por isso o teste no aparelho
([TESTE MOBILE](../TESTE-MOBILE.md)) continua obrigatório.

## Validação manual

[AMBIENTE DE TESTE](../AMBIENTE-DE-TESTE.md): `npm run semear-teste` cria contas
`@teste.local` (senha `teste1234`) com cenários que não se produzem clicando.
Desde 2026-12-03, com o fim do congelamento e do reparo, o Bruno exercita a
sequência quebrada e a Carla o histórico da regra antiga (semana `CONGELADA`
já fechada e o marco legado `REPAROU`).

## Relacionadas

- [Stack](stack.md)
- [Deploy atual](deploy-atual.md)
