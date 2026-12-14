// O schema do Drizzle e escrito a mao; a migration e a verdade. Este teste
// sobe as migrations num banco local e compara tabela, coluna, obrigatoriedade
// e valores de enum. Se alguem mudar uma migration e esquecer o schema.ts (ou
// o contrario), quebra aqui, e nao em producao.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { sql } from 'drizzle-orm';
import { getTableConfig, isPgEnum, PgTable } from 'drizzle-orm/pg-core';
import { prepararBanco } from '../../api/teste/banco.ts';
import * as schema from './schema.ts';

// unknown[]: assim os filtros abaixo estreitam o tipo sem brigar com a uniao
// de tipos exatos de cada tabela e enum.
const itens = Object.values(schema) as unknown[];

describe('schema.ts confere com as migrations', () => {
  let banco: Awaited<ReturnType<typeof prepararBanco>>;

  beforeAll(async () => {
    banco = await prepararBanco();
  });

  afterAll(async () => {
    await banco.fechar();
  });

  it('mesmas tabelas e colunas, com a mesma obrigatoriedade', async () => {
    const doDrizzle = itens
      .filter((t): t is PgTable => t instanceof PgTable)
      .flatMap((t) => {
        const cfg = getTableConfig(t);
        return cfg.columns.map((c) => `${cfg.name}.${c.name} ${c.notNull ? 'NOT NULL' : 'NULL'}`);
      })
      .sort();

    const linhas = await banco.db.execute<{ coluna: string }>(sql`
      select table_name || '.' || column_name || ' ' ||
             case when is_nullable = 'NO' then 'NOT NULL' else 'NULL' end as coluna
      from information_schema.columns
      where table_schema = 'public'
      order by 1
    `);
    const doBanco = linhas.map((l) => l.coluna).sort();

    expect(doDrizzle).toEqual(doBanco);
  });

  it('mesmos enums, com os mesmos valores na mesma ordem', async () => {
    const doDrizzle = Object.fromEntries(
      itens
        .filter(isPgEnum)
        .map((e) => [e.enumName, [...e.enumValues]]),
    );

    const linhas = await banco.db.execute<{ nome: string; valores: string[] }>(sql`
      select t.typname as nome, array_agg(e.enumlabel order by e.enumsortorder) as valores
      from pg_type t
      join pg_enum e on e.enumtypid = t.oid
      join pg_namespace n on n.oid = t.typnamespace
      where n.nspname = 'public'
      group by t.typname
    `);
    const doBanco = Object.fromEntries(linhas.map((l) => [l.nome, l.valores]));

    expect(doDrizzle).toEqual(doBanco);
  });
});
