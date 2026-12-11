// Porte de backend/test/conquistas.e2e-spec.ts: o servico de conquistas
// chamado direto, com o banco recriado das migrations.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { and, eq } from 'drizzle-orm';
import { achievement, weeklyResult, workoutSession } from '../../_shared/db/schema.ts';
import { SessionStatus, WeekStatus } from '../../_shared/regras/enums.ts';
import { montar } from '../teste/harness.ts';

describe('ConquistasService (e2e)', () => {
  let t: Awaited<ReturnType<typeof montar>>;

  beforeAll(async () => {
    t = await montar();
  });

  afterAll(async () => {
    await t.fechar();
  });

  const novoUsuario = () => t.novoUsuario({ nome: 'Fulano', ativo: true });

  async function treinouEm(userId: string, ...dias: string[]) {
    for (const dia of dias) {
      const inicio = new Date(`${dia}T15:00:00Z`);
      await t.db.insert(workoutSession).values({
        userId,
        startedAt: inicio,
        endedAt: new Date(inicio.getTime() + 60 * 60000),
        durationMin: 60,
        status: SessionStatus.COMPLETED,
        dayKey: dia,
      });
    }
  }

  const conquistasDe = (userId: string, code: string) =>
    t.db
      .select()
      .from(achievement)
      .where(and(eq(achievement.userId, userId), eq(achievement.code, code)));

  const codigos = (lista: { code: string }[]) => lista.map((c) => c.code);

  it('quem nao treinou nao conquistou nada', async () => {
    const u = await novoUsuario();

    const r = await t.servicos.conquistas.avaliar(u.id);

    expect(r.novas).toEqual([]);
    expect(r.total).toBe(0);
    expect(r.proximo?.code).toBe('PRIMEIRO_TREINO');
  });

  it('o primeiro treino vira marco, com descricao pronta para a tela', async () => {
    const u = await novoUsuario();
    await treinouEm(u.id, '2026-08-24');

    const r = await t.servicos.conquistas.avaliar(u.id);

    expect(codigos(r.novas)).toContain('PRIMEIRO_TREINO');
    expect(r.novas[0].nome).toBe('Primeiro treino');
  });

  // Sem isto a tela faria a mesma festa em toda visita.
  it('a festa acontece uma vez so', async () => {
    const u = await novoUsuario();
    await treinouEm(u.id, '2026-08-24');

    const antes = await t.servicos.conquistas.avaliar(u.id);
    expect(antes.novas.length).toBeGreaterThan(0);

    await t.servicos.conquistas.marcarVistas(u.id);
    const depois = await t.servicos.conquistas.avaliar(u.id);

    expect(depois.novas).toEqual([]);
    // Mas a conquista continua existindo.
    expect(depois.total).toBeGreaterThan(0);
  });

  it('avaliar duas vezes nao duplica linha', async () => {
    const u = await novoUsuario();
    await treinouEm(u.id, '2026-08-24', '2026-08-25');

    await t.servicos.conquistas.avaliar(u.id);
    await t.servicos.conquistas.avaliar(u.id);

    const linhas = await conquistasDe(u.id, 'PRIMEIRO_TREINO');
    expect(linhas).toHaveLength(1);
  });

  it('duas avaliacoes simultaneas nao duplicam nem quebram', async () => {
    const u = await novoUsuario();
    await treinouEm(u.id, '2026-08-24');

    await Promise.all([t.servicos.conquistas.avaliar(u.id), t.servicos.conquistas.avaliar(u.id)]);

    const linhas = await conquistasDe(u.id, 'PRIMEIRO_TREINO');
    expect(linhas).toHaveLength(1);
  });

  describe('recordes', () => {
    // Comemorar "1 dia seguido" no primeiro treino seria barulho em cima do
    // marco PRIMEIRO_TREINO, que ja esta comemorando a mesma coisa.
    it('a primeira marca nao vira festa', async () => {
      const u = await novoUsuario();
      await treinouEm(u.id, '2026-08-24');

      const r = await t.servicos.conquistas.avaliar(u.id);

      expect(codigos(r.novas)).not.toContain('RECORDE_DIAS');
      const [gravado] = await conquistasDe(u.id, 'RECORDE_DIAS');
      expect(gravado?.value).toBe(1);
      expect(gravado?.seenAt).not.toBeNull();
    });

    it('superar a marca antiga vira festa', async () => {
      const u = await novoUsuario();
      await treinouEm(u.id, '2026-08-24');
      await t.servicos.conquistas.avaliar(u.id);
      await t.servicos.conquistas.marcarVistas(u.id);

      // Dois dias seguidos: o recorde de dias sobe de 1 para 2.
      await treinouEm(u.id, '2026-08-25');
      const r = await t.servicos.conquistas.avaliar(u.id);

      expect(codigos(r.novas)).toContain('RECORDE_DIAS');
      const [gravado] = await conquistasDe(u.id, 'RECORDE_DIAS');
      expect(gravado?.value).toBe(2);
    });

    it('nao comemora de novo sem a marca ter caido', async () => {
      const u = await novoUsuario();
      await treinouEm(u.id, '2026-08-24', '2026-08-25');
      await t.servicos.conquistas.avaliar(u.id);
      await t.servicos.conquistas.marcarVistas(u.id);

      // Treino solto: nao supera a sequencia de 2.
      await treinouEm(u.id, '2026-08-28');
      const r = await t.servicos.conquistas.avaliar(u.id);

      expect(codigos(r.novas)).not.toContain('RECORDE_DIAS');
    });
  });

  it('marco de semanas usa as semanas ja fechadas', async () => {
    const u = await novoUsuario();
    await treinouEm(u.id, '2026-08-24');
    await t.db.insert(weeklyResult).values(
      [1, 2, 3, 4].map((n) => ({
        userId: u.id,
        semanaInicio: `2026-0${n < 4 ? 7 : 8}-0${n}`,
        semanaFim: `2026-0${n < 4 ? 7 : 8}-0${n}`,
        meta: 3,
        treinos: 3,
        status: WeekStatus.CUMPRIDA,
        streakAntes: n - 1,
        streakDepois: n,
      })),
    );

    const r = await t.servicos.conquistas.avaliar(u.id);

    expect(codigos(r.novas)).toContain('PRIMEIRA_SEMANA');
    expect(codigos(r.novas)).toContain('PRIMEIRO_MES');
    expect(codigos(r.novas)).toContain('SEMANAS_4');
  });

  it('nao vaza conquista de outra pessoa', async () => {
    const a = await novoUsuario();
    const b = await novoUsuario();
    await treinouEm(a.id, '2026-08-24');
    await t.servicos.conquistas.avaliar(a.id);

    const r = await t.servicos.conquistas.avaliar(b.id);

    expect(r.novas).toEqual([]);
    expect(r.total).toBe(0);
  });

  it('listar devolve o catalogo inteiro, com o que falta', async () => {
    const u = await novoUsuario();
    await treinouEm(u.id, '2026-08-24');

    const lista = await t.servicos.conquistas.listar(u.id);

    expect(lista.marcos.length).toBeGreaterThanOrEqual(15);
    expect(lista.marcos.find((m) => m.code === 'PRIMEIRO_TREINO')?.conquistado).toBe(true);
    expect(lista.marcos.find((m) => m.code === 'DIAS_200')?.conquistado).toBe(false);
    expect(lista.recordes.find((r) => r.code === 'RECORDE_DIAS')?.valor).toBe(1);
  });

  // O reparo saiu em 2026-12-03: o marco dele virou legado.
  describe('marco legado REPAROU', () => {
    it('nao aparece para quem nao o tem', async () => {
      const u = await novoUsuario();
      await treinouEm(u.id, '2026-08-24');

      const lista = await t.servicos.conquistas.listar(u.id);

      expect(lista.marcos.map((m) => m.code)).not.toContain('REPAROU');
    });

    it('continua aparecendo, conquistado, para quem o ganhou antes', async () => {
      const u = await novoUsuario();
      await treinouEm(u.id, '2026-08-24');
      await t.db.insert(achievement).values({ userId: u.id, code: 'REPAROU', kind: 'MARCO', seenAt: new Date() });

      const lista = await t.servicos.conquistas.listar(u.id);

      expect(lista.marcos.find((m) => m.code === 'REPAROU')?.conquistado).toBe(true);
    });
  });
});
