// Conexao com o Postgres: postgres.js por baixo, Drizzle por cima.
//
// `prepare: false` porque, em producao, a URL e a do pooler do Supabase em
// modo transacao (porta 6543), que nao guarda prepared statements entre
// transacoes. Na conexao direta e nos testes nao faz diferenca.
//
// `max: 1`: cada instancia da Edge Function atende uma requisicao por vez e
// vive pouco; mais conexoes so ocupariam vagas do pooler.

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';

export function conectar(url: string, opcoes: { max?: number } = {}) {
  const cliente = postgres(url, { prepare: false, max: opcoes.max ?? 1 });
  const db = drizzle(cliente, { schema });

  return { db, fechar: () => cliente.end() };
}

export type Db = ReturnType<typeof conectar>['db'];
