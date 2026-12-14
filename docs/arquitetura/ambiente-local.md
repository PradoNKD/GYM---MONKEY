---
title: Ambiente local
type: guia
tags: [arquitetura, infra, testes]
status: estavel
created: 2026-12-03
updated: 2026-12-14
summary: Como o ambiente de desenvolvimento foi montado sem admin nesta máquina — Node 24, PostgreSQL 17 e Deno 2.9.8 portáteis, as armadilhas do Node 26 e do npm 11, e os comandos para subir tudo.
---

# Ambiente local

Montado e verificado em **2026-12-03** numa máquina Windows sem permissão de
administrador. Tudo portátil em `%LOCALAPPDATA%\Programs`. Registro do dia no
[diário](../diario/2026-12-03.md). O passo a passo genérico (outra máquina) está
no [HANDOFF](../HANDOFF.md).

## Node 24 portátil

- **Node 24.23.0** em `%LOCALAPPDATA%\Programs\node-v24.23.0-win-x64`.
- O Node do sistema é o **26**, em `C:\Program Files\nodejs` — **fora** do
  `engines` do backend (`>=22 <25`).
- **No Node 26 os 431 testes do frontend falham**: o `localStorage` nativo do
  Node 25+ atropela o do jsdom. Contorno, se for preciso rodar no 26:
  `NODE_OPTIONS=--no-experimental-webstorage`. O caminho normal é usar o 24.
- `.claude/launch.json` põe o Node 24 **antes** de `C:\Program Files\nodejs` no
  `PATH` para as configurações `frontend`, `frontend-mobile` e `backend`.

## PostgreSQL 17 portátil

| Item | Valor |
|---|---|
| Versão | PostgreSQL **17.12** |
| Binários | `%LOCALAPPDATA%\Programs\pgsql17` |
| Dados | `%LOCALAPPDATA%\Programs\pgsql17-data` |
| Usuário / senha | `postgres` / `postgres` (só local) |
| Bancos | `gym_monkey_dev` e `gym_monkey_test` |
| Serviço do Windows | **não** — precisa ser iniciado à mão |

Iniciar, desacoplado (PowerShell):

```powershell
$data = "$env:LOCALAPPDATA\Programs\pgsql17-data"
Start-Process "$env:LOCALAPPDATA\Programs\pgsql17\bin\pg_ctl.exe" `
  -ArgumentList '-D',$data,'-l',"$data\server.log",'start' -WindowStyle Hidden
```

**Não** rode `pg_ctl start -w` direto no PowerShell: ele trava, porque o servidor
herda o pipe da sessão.

Conferir:

```powershell
& "$env:LOCALAPPDATA\Programs\pgsql17\bin\pg_isready.exe" -h localhost
```

Produção (Supabase) e o CI rodam Postgres 17, o mesmo major do local. Até
2026-12-14 a produção era o Neon, em Postgres 18, e o CI acompanhava.

## Backend

```bash
cd backend
npm ci
npx prisma generate      # necessário: o npm 11 bloqueia o postinstall do Prisma
cp .env.example .env     # e gerar um JWT_SECRET (abaixo)
npx prisma migrate deploy
npm run start:dev        # http://localhost:3000
```

- O **npm 11 bloqueia os scripts de instalação** do Prisma e do bcrypt. O Prisma
  precisa do `npx prisma generate` à mão; o bcrypt carrega do prebuild mesmo
  assim.
- `backend/.env` (não versionado) veio do `.env.example`, com `JWT_SECRET`
  gerado:
  `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.
  Sem segredo de 32+ caracteres o app não sobe.
- `DATABASE_URL` aponta para `gym_monkey_dev`; os e2e usam `gym_monkey_test`
  (padrão em `test/test-db-url.js`).

## Frontend

```bash
cd frontend
npm ci
npm run dev              # http://localhost:5173
```

`frontend/.env` tem `VITE_API_URL=http://localhost:3000`. Para o celular na
mesma rede: `npm run dev:mobile` (ver [TESTE MOBILE](../TESTE-MOBILE.md)).

## Testes — resultado em 2026-12-03 (Node 24)

| Suíte | Resultado |
|---|---|
| Backend unitários (`npm test`) | **172** verdes |
| Backend e2e (`npm run test:e2e`) | **218** verdes |
| Frontend (`npm test`) | **431** verdes |

Contas de teste com cenários prontos: `npm run semear-teste`
([AMBIENTE DE TESTE](../AMBIENTE-DE-TESTE.md)).

## O que a Fase 0 acrescenta

Deno (portátil, como o Node 24) e a CLI do Supabase; dois projetos na nuvem
(`gym-monkey-dev`, `gym-monkey`), sem Docker; testes de SQL e da função contra
este Postgres local. Ver [fases](../produto/fases.md).

| Ferramenta | Onde |
|---|---|
| Deno **2.9.8** (a mesma versão do CI) | `%LOCALAPPDATA%\Programs\deno-2.9.8\deno.exe` |
| CLI do Supabase 3.2 | `%LOCALAPPDATA%\Programs\supabase-cli\supabase.exe` |

Os testes da função estão em [testes e CI](testes-e-ci.md).

## Relacionadas

- [Testes e CI](testes-e-ci.md)
- [Stack](stack.md)
