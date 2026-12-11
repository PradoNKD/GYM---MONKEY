// Porte de backend/test/schema-sessoes.e2e-spec.ts.
//
// Guarda os invariantes de BANCO das sessoes e grupos, agora na migration
// supabase/migrations/20261203150000_schema_inicial.sql: se alguem mexer no
// schema e derrubar uma delas, estes testes quebram.
//
// O que mudou de mecanica:
// - "User" virou `profiles`, com o id vindo de auth.users. Cadastro = linha em
//   auth.users (o gatilho cria o perfil e o vinculo ao grupo) -- e o que
//   `novoUsuario()` faz. Nao ha mais POST /auth/register: quem cadastra e o
//   Supabase Auth.
// - Excluir a conta = apagar a linha de auth.users (o Supabase faz isso); o
//   perfil vai junto em cascata, e dali o resto.
// - O P2002 do Prisma e o 23505 do Postgres.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { count, eq, sql } from 'drizzle-orm';
import {
  group,
  membership,
  profiles,
  sessionCorrection,
  timeEntry,
  workoutSession,
} from '../../_shared/db/schema.ts';
import { montar } from '../teste/harness.ts';

/** Codigo do Postgres do erro; o Drizzle pode embrulhar o erro do driver em `cause`. */
function codigoPg(e: unknown): string | undefined {
  const codigo = (x: unknown) => (x as { code?: string } | null)?.code;
  return codigo(e) ?? codigo((e as { cause?: unknown } | null)?.cause);
}

describe('Schema de sessoes e grupos (e2e)', () => {
  let t: Awaited<ReturnType<typeof montar>>;

  async function criarUsuario() {
    return await t.novoUsuario();
  }

  /** Excluir a conta, como o Supabase faz: apaga de auth.users. */
  async function excluirConta(id: string) {
    await t.db.execute(sql`delete from auth.users where id = ${id}`);
  }

  beforeAll(async () => {
    t = await montar();
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('o grupo padrao foi criado pela migration', async () => {
    const [grupo] = await t.db.select().from(group).where(eq(group.slug, 'gym-monkey'));

    expect(grupo ?? null).not.toBeNull();
    expect(grupo!.name).toBe('GYM MONKEY');
  });

  it('usuario novo nasce com o fuso de Sao Paulo', async () => {
    const u = await criarUsuario();
    const [perfil] = await t.db.select().from(profiles).where(eq(profiles.id, u.id));

    expect(perfil.timezone).toBe('America/Sao_Paulo');
  });

  it('o banco impede dois treinos abertos para a mesma pessoa', async () => {
    const u = await criarUsuario();
    await t.db.insert(workoutSession).values({
      userId: u.id,
      startedAt: new Date(),
      dayKey: '2026-08-26',
    });

    // Segunda sessao OPEN para o mesmo usuario viola o indice parcial.
    let capturado: unknown;
    try {
      await t.db.insert(workoutSession).values({
        userId: u.id,
        startedAt: new Date(),
        dayKey: '2026-08-26',
      });
    } catch (e) {
      capturado = e;
    }
    expect(capturado).toBeDefined();
    expect(codigoPg(capturado)).toBe('23505');
  });

  it('depois de fechar a sessao, da pra abrir outra', async () => {
    const u = await criarUsuario();
    const [aberta] = await t.db
      .insert(workoutSession)
      .values({ userId: u.id, startedAt: new Date(), dayKey: '2026-08-26' })
      .returning();

    await t.db
      .update(workoutSession)
      .set({ status: 'COMPLETED', endedAt: new Date(), durationMin: 45 })
      .where(eq(workoutSession.id, aberta.id));

    const [nova] = await t.db
      .insert(workoutSession)
      .values({ userId: u.id, startedAt: new Date(), dayKey: '2026-08-26' })
      .returning();
    expect(nova.status).toBe('OPEN');
  });

  it('duas pessoas podem ter treinos abertos ao mesmo tempo', async () => {
    const a = await criarUsuario();
    const b = await criarUsuario();

    await t.db.insert(workoutSession).values({
      userId: a.id,
      startedAt: new Date(),
      dayKey: '2026-08-26',
    });
    const [outra] = await t.db
      .insert(workoutSession)
      .values({ userId: b.id, startedAt: new Date(), dayKey: '2026-08-26' })
      .returning();

    expect(outra.status).toBe('OPEN');
  });

  it('a correcao guarda autor, motivo e o antes/depois', async () => {
    const u = await criarUsuario();
    const [sessao] = await t.db
      .insert(workoutSession)
      .values({
        userId: u.id,
        startedAt: new Date('2026-08-26T10:00:00Z'),
        dayKey: '2026-08-26',
        status: 'COMPLETED',
        endedAt: new Date('2026-08-26T11:00:00Z'),
        durationMin: 60,
      })
      .returning();

    const [correcao] = await t.db
      .insert(sessionCorrection)
      .values({
        sessionId: sessao.id,
        authorId: u.id,
        reason: 'Esqueci de finalizar',
        endedAtBefore: new Date('2026-08-26T11:00:00Z'),
        endedAtAfter: new Date('2026-08-26T11:30:00Z'),
      })
      .returning();

    expect(correcao.reason).toBe('Esqueci de finalizar');
    expect(correcao.authorId).toBe(u.id);
    expect(correcao.endedAtAfter).toEqual(new Date('2026-08-26T11:30:00Z'));
  });

  it('apagar o autor anonimiza a correcao, sem apagar o rastro (LGPD)', async () => {
    const dono = await criarUsuario();
    const supervisor = await criarUsuario();
    const [sessao] = await t.db
      .insert(workoutSession)
      .values({ userId: dono.id, startedAt: new Date(), dayKey: '2026-08-26', status: 'COMPLETED' })
      .returning();
    const [correcao] = await t.db
      .insert(sessionCorrection)
      .values({ sessionId: sessao.id, authorId: supervisor.id, reason: 'Ajuste do supervisor' })
      .returning();

    // Excluir a conta tem de funcionar (nao pode ser bloqueado pela auditoria).
    await excluirConta(supervisor.id);

    const [depois] = await t.db
      .select()
      .from(sessionCorrection)
      .where(eq(sessionCorrection.id, correcao.id));
    expect(depois ?? null).not.toBeNull();
    expect(depois!.reason).toBe('Ajuste do supervisor');
    expect(depois!.authorId).toBeNull();
  });

  it('conta nova nasce vinculada ao grupo padrao', async () => {
    // Passa pelo cadastro de verdade (auth.users + gatilho), nao criando o
    // perfil direto no banco.
    const u = await t.novoUsuario({ nome: 'Novato' });

    const vinculos = await t.db
      .select({ slug: group.slug })
      .from(membership)
      .innerJoin(group, eq(group.id, membership.groupId))
      .where(eq(membership.userId, u.id));

    expect(vinculos).toHaveLength(1);
    expect(vinculos[0].slug).toBe('gym-monkey');
  });

  it('a sessao de um usuario novo ja sai com grupo', async () => {
    const u = await t.novoUsuario({ nome: 'Novato' });

    const sessao = await t.servicos.sessoes.abrir(u.id);

    expect(sessao.groupId).not.toBeNull();
  });

  it('excluir a conta apaga o historico antigo junto (LGPD)', async () => {
    const u = await t.novoUsuario({ nome: 'Sai' });
    await t.db.insert(timeEntry).values({ userId: u.id, type: 'CHECK_IN' });
    await t.db.insert(workoutSession).values({
      userId: u.id,
      startedAt: new Date(),
      dayKey: '2026-08-26',
      status: 'COMPLETED',
    });

    // Sem o Cascade no TimeEntry, isto falhava com erro de chave estrangeira --
    // ou seja, nenhum usuario que ja bateu ponto poderia ser excluido.
    await excluirConta(u.id);

    const [pontos] = await t.db
      .select({ total: count() })
      .from(timeEntry)
      .where(eq(timeEntry.userId, u.id));
    const [sessoes] = await t.db
      .select({ total: count() })
      .from(workoutSession)
      .where(eq(workoutSession.userId, u.id));
    expect(pontos.total).toBe(0);
    expect(sessoes.total).toBe(0);
  });

  it('apagar a sessao leva as correcoes junto (nao deixa orfao)', async () => {
    const u = await criarUsuario();
    const [sessao] = await t.db
      .insert(workoutSession)
      .values({ userId: u.id, startedAt: new Date(), dayKey: '2026-08-26', status: 'COMPLETED' })
      .returning();
    await t.db.insert(sessionCorrection).values({
      sessionId: sessao.id,
      authorId: u.id,
      reason: 'teste',
    });

    await t.db.delete(workoutSession).where(eq(workoutSession.id, sessao.id));

    const [{ total }] = await t.db
      .select({ total: count() })
      .from(sessionCorrection)
      .where(eq(sessionCorrection.sessionId, sessao.id));
    expect(total).toBe(0);
  });
});
