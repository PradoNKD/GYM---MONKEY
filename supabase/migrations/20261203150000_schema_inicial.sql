-- Schema inicial do Gym Monkey no Supabase (Fase 0).
--
-- Ponto de partida: o schema do Prisma depois de todas as migrations de
-- backend/prisma/migrations (ate 20261203132624_fim_do_congelamento). Mesmas
-- tabelas, colunas, enums, indices e regras de exclusao, com estas diferencas:
--
-- 1. "User" vira "profiles", e o id dele E o id de auth.users. A senha mora no
--    Supabase Auth, entao "passwordHash" sai daqui. A linha nasce pelo gatilho
--    do cadastro (fim do arquivo) e cai em cascata quando o usuario do Auth e
--    excluido -- e, com ela, tudo o que pertence a pessoa (LGPD).
-- 2. Ids viram uuid de verdade (no Prisma eram TEXT com UUID dentro). O
--    profiles.id tem de casar com auth.users.id, que e uuid; e a migracao de
--    dados copia os mesmos valores, entao nenhuma chave e remapeada.
-- 3. Instantes viram timestamptz. Os valores do Prisma ja eram UTC; a migracao
--    de dados le cada um como UTC. A precisao continua em milissegundos (3),
--    a mesma do Date do JavaScript, para comparar o que se leu com o que se
--    gravou sem sobra de microssegundos.
-- 4. "updatedAt" e preenchido por gatilho, nao pelo cliente (era o @updatedAt
--    do Prisma).
-- 5. RLS ligado em todas as tabelas e nenhuma politica: nesta fase o navegador
--    nao le tabela nenhuma direto, so a Edge Function `api`.
--
-- Datas de calendario ("dayKey", "semanaInicio", "metaValidaDe"...) continuam
-- TEXT no formato YYYY-MM-DD, ja no fuso da pessoa: as regras puras trabalham
-- com essas strings, e o historico de producao esta assim.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type "Role" as enum ('USER', 'SUPERVISOR');

-- Legado: so a tabela "TimeEntry" usa.
create type "TimeEntryType" as enum ('CHECK_IN', 'CHECK_OUT');

create type "SessionStatus" as enum ('OPEN', 'COMPLETED', 'SHORT', 'AUTO_CLOSED');

create type "WorkoutType" as enum (
  'PEITO', 'COSTAS', 'PERNAS', 'OMBROS', 'BRACOS', 'ABDOMEN', 'CARDIO',
  'CORPO_INTEIRO', 'OUTRO'
);

create type "SessionSource" as enum ('APP', 'BACKFILL', 'SYSTEM', 'CORRECTION');

-- CONGELADA e legado (fim do congelamento, 03/12): nenhuma semana nova recebe
-- esse status, mas as semanas que producao ja fechou assim continuam validas.
create type "WeekStatus" as enum ('CUMPRIDA', 'CONGELADA', 'PERDIDA');

create type "AchievementKind" as enum ('MARCO', 'RECORDE');

-- ---------------------------------------------------------------------------
-- Funcao comum: "updatedAt" sempre do servidor
-- ---------------------------------------------------------------------------

create function public.tocar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new."updatedAt" := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

create table public.profiles (
  "id"        uuid primary key references auth.users (id) on delete cascade,
  "name"      text not null,
  -- Copia do e-mail do Auth, minusculo, para listagens e para o supervisor.
  -- O app nao tem troca de e-mail; se um dia tiver, ela precisa atualizar aqui.
  "email"     text not null,
  "role"      "Role" not null default 'USER',
  -- Falso = conta pendente de aprovacao do supervisor. E o portao de entrada
  -- (o "Confirm email" do Auth fica desligado).
  "active"    boolean not null default false,
  "createdAt" timestamptz(3) not null default now(),
  -- Instantes em UTC, agregacao neste fuso. Trocar de fuso esticaria a semana.
  "timezone"  text not null default 'America/Sao_Paulo'
);

create unique index "profiles_email_key" on public.profiles ("email");

-- Legado: o "ponto" de antes das sessoes (v0.9). So leitura.
create table public."TimeEntry" (
  "id"        uuid primary key default gen_random_uuid(),
  "type"      "TimeEntryType" not null,
  "timestamp" timestamptz(3) not null default now(),
  "userId"    uuid not null references public.profiles ("id") on delete cascade on update cascade
);

create index "TimeEntry_userId_idx" on public."TimeEntry" ("userId");

-- Hoje existe um grupo so (o padrao, criado abaixo). Ficou porque as sessoes
-- guardam o "groupId" e o historico de producao tem esse vinculo.
create table public."Group" (
  "id"        uuid primary key default gen_random_uuid(),
  "name"      text not null,
  "slug"      text not null,
  "createdAt" timestamptz(3) not null default now()
);

create unique index "Group_slug_key" on public."Group" ("slug");

create table public."Membership" (
  "id"        uuid primary key default gen_random_uuid(),
  "userId"    uuid not null references public.profiles ("id") on delete cascade on update cascade,
  "groupId"   uuid not null references public."Group" ("id") on delete cascade on update cascade,
  "createdAt" timestamptz(3) not null default now()
);

create index "Membership_groupId_idx" on public."Membership" ("groupId");
create unique index "Membership_userId_groupId_key" on public."Membership" ("userId", "groupId");

create table public."WorkoutSession" (
  "id"           uuid primary key default gen_random_uuid(),
  "userId"       uuid not null references public.profiles ("id") on delete cascade on update cascade,
  "groupId"      uuid references public."Group" ("id") on delete set null on update cascade,
  "startedAt"    timestamptz(3) not null,
  "endedAt"      timestamptz(3),
  "durationMin"  integer,
  "status"       "SessionStatus" not null default 'OPEN',
  "source"       "SessionSource" not null default 'APP',
  -- YYYY-MM-DD no fuso da pessoa.
  "dayKey"       text not null,
  "workoutTypes" "WorkoutType"[],
  "effort"       integer,
  "note"         text,
  "createdAt"    timestamptz(3) not null default now(),
  "updatedAt"    timestamptz(3) not null default now()
);

create index "WorkoutSession_userId_dayKey_idx" on public."WorkoutSession" ("userId", "dayKey");
create index "WorkoutSession_userId_startedAt_idx" on public."WorkoutSession" ("userId", "startedAt");
create index "WorkoutSession_groupId_dayKey_idx" on public."WorkoutSession" ("groupId", "dayKey");

-- No maximo uma sessao aberta por pessoa. A checagem no codigo nao basta: dois
-- check-ins simultaneos passariam os dois. No Prisma este indice so existia na
-- migration 20260826174921 (o schema.prisma nao expressa indice parcial).
create unique index "WorkoutSession_um_aberto_por_usuario"
  on public."WorkoutSession" ("userId")
  where "status" = 'OPEN';

create trigger "WorkoutSession_updatedAt"
  before update on public."WorkoutSession"
  for each row execute function public.tocar_updated_at();

-- Trilha somente-append das correcoes. Nulo em antes/depois = campo nao mexido.
create table public."SessionCorrection" (
  "id"              uuid primary key default gen_random_uuid(),
  "sessionId"       uuid not null references public."WorkoutSession" ("id") on delete cascade on update cascade,
  -- Excluir a conta do autor anonimiza a correcao, sem apagar o rastro.
  "authorId"        uuid references public.profiles ("id") on delete set null on update cascade,
  "reason"          text not null,
  "createdAt"       timestamptz(3) not null default now(),
  "startedAtBefore" timestamptz(3),
  "startedAtAfter"  timestamptz(3),
  "endedAtBefore"   timestamptz(3),
  "endedAtAfter"    timestamptz(3),
  "statusBefore"    "SessionStatus",
  "statusAfter"     "SessionStatus"
);

create index "SessionCorrection_sessionId_idx" on public."SessionCorrection" ("sessionId");
create index "SessionCorrection_authorId_idx" on public."SessionCorrection" ("authorId");

-- Uma linha por pessoa, criada na primeira leitura (nao no cadastro).
create table public."WeeklyGoal" (
  "userId"       uuid primary key references public.profiles ("id") on delete cascade on update cascade,
  "meta"         integer not null default 3,
  "metaPendente" integer,
  -- Segunda-feira (YYYY-MM-DD) a partir da qual a meta pendente vale.
  "metaValidaDe" text,
  "createdAt"    timestamptz(3) not null default now(),
  "updatedAt"    timestamptz(3) not null default now()
);

create trigger "WeeklyGoal_updatedAt"
  before update on public."WeeklyGoal"
  for each row execute function public.tocar_updated_at();

-- Fechamento de uma semana. A linha mais recente e, sozinha, o estado atual.
create table public."WeeklyResult" (
  "id"                uuid primary key default gen_random_uuid(),
  "userId"            uuid not null references public.profiles ("id") on delete cascade on update cascade,
  "semanaInicio"      text not null,
  "semanaFim"         text not null,
  "meta"              integer not null,
  "treinos"           integer not null,
  "status"            "WeekStatus" not null,
  "streakAntes"       integer not null,
  "streakDepois"      integer not null,
  -- Colunas legadas do congelamento e do reparo: mantidas pelo historico, nao
  -- mais escritas. Nulo em "tokensDepois" = "nao se aplica".
  "reparo"            boolean not null default false,
  "congelamentoUsado" boolean not null default false,
  "tokensDepois"      integer,
  "streakSalva"       integer,
  "cumpridasSeguidas" integer not null default 0,
  "ultimoReparoEm"    text,
  "createdAt"         timestamptz(3) not null default now()
);

-- O unico tambem serve de indice para (userId, semanaInicio); o indice comum
-- duplicado que o Prisma tinha nao foi trazido.
create unique index "WeeklyResult_userId_semanaInicio_key" on public."WeeklyResult" ("userId", "semanaInicio");

-- O catalogo de conquistas vive no codigo; aqui so o que cada pessoa ganhou.
create table public."Achievement" (
  "id"         uuid primary key default gen_random_uuid(),
  "userId"     uuid not null references public.profiles ("id") on delete cascade on update cascade,
  "code"       text not null,
  "kind"       "AchievementKind" not null,
  -- So recorde.
  "value"      integer,
  "unlockedAt" timestamptz(3) not null default now(),
  -- Nulo = festa ainda nao mostrada.
  "seenAt"     timestamptz(3)
);

-- Comeca por "userId", entao tambem atende a busca por pessoa: o indice so de
-- "userId" que o Prisma tinha seria redundante e nao foi trazido.
create unique index "Achievement_userId_code_key" on public."Achievement" ("userId", "code");

-- Catalogo de exercicios por pessoa, montado a partir do que ela escreve.
create table public."Exercise" (
  "id"        uuid primary key default gen_random_uuid(),
  "userId"    uuid not null references public.profiles ("id") on delete cascade on update cascade,
  "name"      text not null,
  "slug"      text not null,
  "createdAt" timestamptz(3) not null default now()
);

-- Idem: atende a busca por pessoa, sem o indice so de "userId" do Prisma.
create unique index "Exercise_userId_slug_key" on public."Exercise" ("userId", "slug");

create table public."ExerciseSet" (
  "id"         uuid primary key default gen_random_uuid(),
  "sessionId"  uuid not null references public."WorkoutSession" ("id") on delete cascade on update cascade,
  "exerciseId" uuid not null references public."Exercise" ("id") on delete cascade on update cascade,
  "position"   integer not null,
  "reps"       integer not null,
  -- Gramas inteiros; nulo = peso do corpo.
  "weightG"    integer,
  "createdAt"  timestamptz(3) not null default now()
);

create index "ExerciseSet_sessionId_idx" on public."ExerciseSet" ("sessionId");
create index "ExerciseSet_exerciseId_createdAt_idx" on public."ExerciseSet" ("exerciseId", "createdAt");

-- ---------------------------------------------------------------------------
-- Grupo padrao
-- ---------------------------------------------------------------------------

-- Todo cadastro novo entra nele (gatilho abaixo). Na migracao de dados, o
-- script troca este id pelo id que o grupo tem no Neon (o ON UPDATE CASCADE
-- leva os vinculos junto), para as sessoes antigas continuarem apontando
-- para o mesmo grupo.
insert into public."Group" ("name", "slug") values ('GYM MONKEY', 'gym-monkey');

-- ---------------------------------------------------------------------------
-- Cadastro: cada usuario novo do Auth ganha um perfil e o vinculo ao grupo
-- ---------------------------------------------------------------------------

-- Roda como dono (security definer) porque quem insere em auth.users e o
-- servico do Auth, sem permissao nas tabelas do app.
--
-- Do metadata do cadastro so se le o nome. Papel e aprovacao NUNCA vem dele
-- (quem se cadastra escreve o metadata que quiser): todo perfil nasce USER e
-- inativo, e so o supervisor muda isso.
--
-- Na migracao de dados o script cria o usuario no Auth (este gatilho cria o
-- perfil padrao) e depois sobrescreve o perfil com nome, papel, aprovacao,
-- fuso e data do Neon. O ON CONFLICT e so defesa: um cadastro nunca deve
-- falhar por causa de um perfil que, por qualquer motivo, ja exista.
create function public.criar_perfil_no_cadastro()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome text := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 80), '');
begin
  insert into public.profiles ("id", "name", "email")
  values (
    new.id,
    coalesce(nome, split_part(new.email, '@', 1)),
    lower(new.email)
  )
  on conflict ("id") do nothing;

  insert into public."Membership" ("userId", "groupId")
  select new.id, g."id"
  from public."Group" g
  where g."slug" = 'gym-monkey'
  on conflict ("userId", "groupId") do nothing;

  return new;
end;
$$;

revoke execute on function public.criar_perfil_no_cadastro() from public, anon, authenticated;

create trigger criar_perfil_no_cadastro
  after insert on auth.users
  for each row execute function public.criar_perfil_no_cadastro();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

-- Ligado em todas e sem politica nenhuma: anon e authenticated nao leem nem
-- escrevem nada pela API REST. Quem acessa e a Edge Function, com um papel que
-- ignora RLS. Leitura direta com politica fica para depois, tabela por tabela.
alter table public.profiles            enable row level security;
alter table public."TimeEntry"         enable row level security;
alter table public."Group"             enable row level security;
alter table public."Membership"        enable row level security;
alter table public."WorkoutSession"    enable row level security;
alter table public."SessionCorrection" enable row level security;
alter table public."WeeklyGoal"        enable row level security;
alter table public."WeeklyResult"      enable row level security;
alter table public."Achievement"       enable row level security;
alter table public."Exercise"          enable row level security;
alter table public."ExerciseSet"       enable row level security;
