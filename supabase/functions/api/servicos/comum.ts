// Pecas que os servicos dividem.

import { eq } from 'drizzle-orm';
import type { Db } from '../../_shared/db/conexao.ts';
import { profiles } from '../../_shared/db/schema.ts';
import { erro } from '../erros.ts';

/** O relogio e injetado para os testes congelarem o tempo (era o `agora()` do Nest). */
export type Relogio = () => Date;

export const relogioDoSistema: Relogio = () => new Date();

/**
 * Violacao de unicidade no Postgres (era o P2002 do Prisma). O Drizzle embrulha
 * o erro do driver, entao o codigo pode estar no proprio erro ou na causa.
 */
export function ehConflito(e: unknown): boolean {
  const codigo = (x: unknown) => (x as { code?: string } | null)?.code;
  return codigo(e) === '23505' || codigo((e as { cause?: unknown } | null)?.cause) === '23505';
}

export async function fusoDoUsuario(db: Db, userId: string): Promise<string> {
  const [u] = await db
    .select({ timezone: profiles.timezone })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  if (!u) throw erro(404, 'Usuario nao encontrado');
  return u.timezone;
}
