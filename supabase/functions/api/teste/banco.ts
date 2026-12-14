// Banco de teste: um Postgres local, recriado do zero a cada arquivo de teste,
// com o auth falso e as migrations de supabase/migrations na ordem. O schema
// testado e exatamente o que vai para o Supabase.
//
// TEST_DATABASE_URL troca o banco (padrao: o Postgres portatil desta maquina,
// ver docs/arquitetura/ambiente-local.md). O banco dessa URL e APAGADO.

import { eq, sql } from 'drizzle-orm';
import postgres from 'postgres';
import { conectar, type Db } from '../../_shared/db/conexao.ts';
import { profiles } from '../../_shared/db/schema.ts';
import type { Role } from '../../_shared/regras/enums.ts';

const URL_PADRAO = 'postgres://postgres:postgres@localhost:5432/gym_monkey_fn_test';

export const URL_TESTE = Deno.env.get('TEST_DATABASE_URL') ?? URL_PADRAO;

const PASTA_MIGRATIONS = new URL('../../../migrations/', import.meta.url);

async function executarArquivo(sqlCli: postgres.Sql, arquivo: URL) {
  await sqlCli.unsafe(await Deno.readTextFile(arquivo));
}

export async function prepararBanco() {
  const alvo = new URL(URL_TESTE);
  const nome = decodeURIComponent(alvo.pathname.slice(1));
  if (!nome.includes('test')) {
    throw new Error(`Recuso apagar "${nome}": o banco de teste precisa ter "test" no nome`);
  }

  const manutencao = new URL(URL_TESTE);
  manutencao.pathname = '/postgres';
  const admin = postgres(manutencao.toString(), { max: 1, onnotice: () => {} });
  await admin.unsafe(`drop database if exists "${nome}" with (force)`);
  await admin.unsafe(`create database "${nome}"`);
  await admin.end();

  const cli = postgres(URL_TESTE, { max: 1, onnotice: () => {} });
  await executarArquivo(cli, new URL('./auth-falso.sql', import.meta.url));

  const migrations: string[] = [];
  for await (const entrada of Deno.readDir(PASTA_MIGRATIONS)) {
    if (entrada.isFile && entrada.name.endsWith('.sql')) migrations.push(entrada.name);
  }
  for (const nomeArquivo of migrations.sort()) {
    await executarArquivo(cli, new URL(nomeArquivo, PASTA_MIGRATIONS));
  }
  await cli.end();

  return conectar(URL_TESTE, { max: 4 });
}

/**
 * Cria a pessoa como o Supabase cria: linha em auth.users, e o gatilho do
 * cadastro faz o perfil. Depois ajusta aprovacao e papel, como faria o
 * supervisor.
 */
export async function criarUsuario(
  db: Db,
  dados: { nome: string; email: string; ativo?: boolean; papel?: Role },
): Promise<string> {
  const id = crypto.randomUUID();

  await db.execute(sql`
    insert into auth.users (id, email, raw_user_meta_data)
    values (${id}, ${dados.email}, ${JSON.stringify({ name: dados.nome })}::jsonb)
  `);
  await db
    .update(profiles)
    .set({ active: dados.ativo ?? true, role: dados.papel ?? 'USER' })
    .where(eq(profiles.id, id));

  return id;
}
