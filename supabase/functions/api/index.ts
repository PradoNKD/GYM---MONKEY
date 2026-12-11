// Ponto de entrada da Edge Function: le o ambiente, conecta e serve.
//
// SUPABASE_URL e SUPABASE_DB_URL o Supabase injeta sozinho em toda funcao.
// DATABASE_URL (opcional, secret da funcao) troca a conexao direta pela do
// pooler em modo transacao, se a medicao do passo 5e mostrar que compensa.
// GIT_COMMIT (opcional) e o SHA do deploy, para o /health dizer o que esta no ar.

import { conectar } from '../_shared/db/conexao.ts';
import { criarApp } from './app.ts';
import { verificadorDoSupabase } from './auth.ts';
import { versaoDoBuild } from './versao.ts';

function obrigatoria(nome: string): string {
  const valor = Deno.env.get(nome);
  if (!valor) throw new Error(`Variavel de ambiente ${nome} nao definida`);
  return valor;
}

const ambiente = Deno.env.toObject();
const supabaseUrl = obrigatoria('SUPABASE_URL');
const { db } = conectar(ambiente.DATABASE_URL || obrigatoria('SUPABASE_DB_URL'));

const app = criarApp({
  db,
  verificarToken: verificadorDoSupabase(supabaseUrl),
  frontendUrl: ambiente.FRONTEND_URL || 'http://localhost:5173',
  versao: versaoDoBuild(ambiente),
});

Deno.serve(app.fetch);
