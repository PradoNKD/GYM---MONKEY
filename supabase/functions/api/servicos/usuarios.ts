// Painel do supervisor (aprovar e mudar papel) e o ponto antigo -- porte do
// UsersService e do TimeEntriesService do Nest.

import { asc, desc, eq } from 'drizzle-orm';
import type { Db } from '../../_shared/db/conexao.ts';
import { profiles, timeEntry } from '../../_shared/db/schema.ts';
import { Role } from '../../_shared/regras/enums.ts';
import { erro } from '../erros.ts';

/** Campos seguros para listagem. */
const publico = {
  id: profiles.id,
  name: profiles.name,
  email: profiles.email,
  role: profiles.role,
  active: profiles.active,
  createdAt: profiles.createdAt,
};

export class Usuarios {
  constructor(private readonly db: Db) {}

  /** Pendentes primeiro (active = false), depois por ordem de cadastro. */
  listar() {
    return this.db
      .select(publico)
      .from(profiles)
      .orderBy(asc(profiles.active), asc(profiles.createdAt));
  }

  async alterarAcesso(
    actorId: string,
    id: string,
    dados: { active?: boolean; role?: Role },
  ) {
    const [alvo] = await this.db.select({ id: profiles.id }).from(profiles).where(eq(profiles.id, id));
    if (!alvo) throw erro(404, 'Usuario nao encontrado');

    // Trava anti-lockout: o supervisor nao se desativa nem se rebaixa.
    if (id === actorId && dados.active === false) {
      throw erro(403, 'Voce nao pode desativar a propria conta');
    }
    if (id === actorId && dados.role !== undefined && dados.role !== Role.SUPERVISOR) {
      throw erro(403, 'Voce nao pode rebaixar a propria conta');
    }

    const mudancas: { active?: boolean; role?: Role } = {};
    if (dados.active !== undefined) mudancas.active = dados.active;
    if (dados.role !== undefined) mudancas.role = dados.role;

    if (Object.keys(mudancas).length === 0) {
      const [atual] = await this.db.select(publico).from(profiles).where(eq(profiles.id, id));
      return atual;
    }

    const [salvo] = await this.db.update(profiles).set(mudancas).where(eq(profiles.id, id)).returning(publico);
    return salvo;
  }

  /** Legado: o ponto de antes das sessoes, so leitura. */
  pontoAntigo(userId: string) {
    return this.db
      .select()
      .from(timeEntry)
      .where(eq(timeEntry.userId, userId))
      .orderBy(desc(timeEntry.timestamp));
  }
}
