---
title: Deploy atual
type: nota
tags: [arquitetura, deploy, infra]
status: estavel
created: 2026-12-03
updated: 2026-12-03
summary: Como o app está no ar hoje — GitHub Pages + Render free (Oregon) + Neon (sa-east-1), variáveis, /health, a armadilha do CORS e o monitor externo. A ser substituído pela Fase 0.
---

# Deploy atual

> **A ser substituído pela [Fase 0](../produto/fases.md)** (Supabase em São
> Paulo). Render e Neon só saem depois de uma semana estável no Supabase. Até
> lá, isto é o que está no ar.

| Peça | Onde | Endereço |
|---|---|---|
| Frontend | GitHub Pages | <https://pradonkd.github.io/GYM---MONKEY/> |
| API | Render, web service **free**, região **Oregon** (padrão; o `render.yaml` não define `region`) | <https://gym-monkey-api.onrender.com> |
| Banco | Neon, Postgres 18, `sa-east-1` | host **direto**, não o pooler |

Escolha e trade-off: [stack gratuita](../decisoes/2026-08-18-stack-gratuita-pages-render-neon.md).

## Frontend — GitHub Pages

- Workflow `.github/workflows/deploy-pages.yml`: dispara em push na `main` que
  toque `frontend/**` (ou o próprio workflow), ou à mão.
- Build com `VITE_BASE=/GYM---MONKEY/` (subcaminho do Pages) e `VITE_API_URL`
  vindo da **variável de repositório** (Settings → Secrets and variables →
  Actions → Variables). **Sem ela o workflow falha de propósito**, para não
  publicar um front apontando para localhost.
- Settings → Pages: source = GitHub Actions.
- Permissões separadas: o job de build só tem `contents: read`; `pages: write` e
  `id-token: write` ficam só no job de deploy. `VITE_API_URL` chega por `env:`,
  não interpolada no script.

## API — Render

Criada como **Blueprint** a partir do `render.yaml`:

- `rootDir: backend`, `buildCommand: npm ci && npm run build`
  (`postinstall` roda `prisma generate`).
- `startCommand: npm run release && npm run start:prod` — `release` é
  `prisma migrate deploy`. No free não há `preDeployCommand`; o `&&` garante que a
  API só sobe se a migration passou. **Nenhuma migration é manual.**
- `healthCheckPath: /health`, `NODE_VERSION=22`.
- Segredos `sync: false`, preenchidos no painel:

| Variável | Valor |
|---|---|
| `DATABASE_URL` | Connection string do Neon, **só o valor** (sem `DATABASE_URL=` nem aspas), com `?sslmode=require`, host **direto** |
| `JWT_SECRET` | Segredo próprio de produção, 32+ caracteres (o app não sobe sem) |
| `FRONTEND_URL` | `https://pradonkd.github.io` — **só o origin** |

O Render injeta `PORT` e `RENDER_GIT_COMMIT`.

### A armadilha do CORS

O CORS casa por **origin**. `FRONTEND_URL` com o caminho do repositório
(`.../GYM---MONKEY`) quebra o app. Trocar `FRONTEND_URL` exige redeploy; depois,
smoke test: registrar → login → check-in → check-out.

### Outras armadilhas que custaram tempo

- Colar a linha inteira do `.env` do Neon no campo do Render faz a API subir e o
  `/health` devolver 503 `database: down`.
- Migration por conexão **pooled** pode falhar; use a direta.
- `.ts` fora de `src/` entrando na compilação muda a saída para
  `dist/src/main.js` e derruba o `start:prod` (aconteceu em 2026-08-24 com
  `scripts/`, que hoje fica fora do build).

## `/health`

`GET /health` faz `SELECT 1` e devolve
`{"status":"ok","database":"up","version":"<sha curto>"}`; 503 com
`"database":"down"` = API de pé sem falar com o banco. O `version` diz **qual
build está no ar** — mostra o último commit que chegou ao build do backend, então
fica atrás do `HEAD` quando o commit é só de frontend
([decisão](../decisoes/2026-08-28-health-informa-a-versao.md)).

## Cold start e monitor externo

O free do Render dorme após ~15 min. Medido: **73,1 s** (2026-09-10) e **77,7 s**
(2026-12-03) no primeiro acesso; ~400 ms acordado (Oregon ↔ São Paulo).

- O ping por GitHub Actions foi [removido](../decisoes/2026-09-16-ping-do-github-actions-removido.md)
  em 2026-09-16: disparava a cada ~139 min, não a cada 5.
- Substituto: **cron-job.org**, `GET /health` a cada 5 min, fuso
  `America/Sao_Paulo`, **só das 5 h às 23 h** (o free dá 750 h/mês; acordado o mês
  todo consome ~744, das 5 h às 24 h ~590). Roteiro em
  [MANTER ACORDADO](../MANTER-ACORDADO.md). Um timeout isolado no primeiro
  disparo é esperado.
- A janela de 90 s no cliente continua como rede de segurança
  ([cold start](../regras/cold-start-e-falha-de-rede.md)).

## Manutenção pontual em produção

Scripts rodam contra o banco do `DATABASE_URL` exportado no próprio shell
(nunca gravado em arquivo do repositório): `npm run set-role`,
`npm run reverter-correcao`, `npm run backfill-sessoes`. O `semear-teste`
**recusa** host que não seja local. A senha do Neon foi rotacionada em
2026-08-28 depois de ter sido colada em chat.

## Sem staging

Não existe ambiente compartilhado de teste: o Pages publica um site por
repositório. O par "ambiente local + `/health` com a versão" cobre o mesmo
problema ([AMBIENTE DE TESTE](../AMBIENTE-DE-TESTE.md)).

## Relacionadas

- [Pesquisa de hospedagem](../pesquisas/hospedagem-e-supabase.md)
- [Testes e CI](testes-e-ci.md)
- [HANDOFF](../HANDOFF.md) — configuração de produção em detalhe
