// Porte de backend/test/time-entries.e2e-spec.ts.
//
// /time-entries ficou SOMENTE LEITURA na auditoria de seguranca de 2026-08-27.
// Estes testes cobrem as duas metades disso: a leitura continua funcionando e
// isolada por usuario, e as rotas de escrita nao existem mais para ninguem.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { eq } from 'drizzle-orm';
import { profiles, timeEntry } from '../../_shared/db/schema.ts';
import { montar } from '../teste/harness.ts';

describe('Time entries / auditoria somente-leitura (e2e)', () => {
  let t: Awaited<ReturnType<typeof montar>>;

  let tokenUserA: string;
  let tokenUserB: string;
  let idUserB: string;

  // Registros criados direto no banco: nao existe mais rota que os crie. Sao
  // dados historicos, de antes do backfill da v0.9.
  let idAntigo: string;
  let idRecente: string;

  // Novo usuario entra inativo: "registra", aprova direto no banco (como faria
  // o supervisor) e o token passa a valer.
  async function registrarAtivoELogar(nome: string) {
    const u = await t.novoUsuario({ nome, ativo: false });
    await t.db.update(profiles).set({ active: true }).where(eq(profiles.id, u.id));
    return u;
  }

  beforeAll(async () => {
    t = await montar();

    const a = await registrarAtivoELogar('Usuario A');
    const b = await registrarAtivoELogar('Usuario B');
    tokenUserA = a.token;
    tokenUserB = b.token;
    idUserB = b.id;

    const [antigo] = await t.db
      .insert(timeEntry)
      .values({ userId: a.id, type: 'CHECK_IN', timestamp: new Date('2026-08-18T09:00:00.000Z') })
      .returning();
    const [recente] = await t.db
      .insert(timeEntry)
      .values({ userId: a.id, type: 'CHECK_OUT', timestamp: new Date('2026-08-18T10:30:00.000Z') })
      .returning();
    idAntigo = antigo.id;
    idRecente = recente.id;
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('bloqueia acesso sem token (401)', async () => {
    expect((await t.api.get('/time-entries')).status).toBe(401);
  });

  it('bloqueia acesso com token invalido (401)', async () => {
    expect((await t.api.get('/time-entries', 'token-invalido')).status).toBe(401);
  });

  it('GET /time-entries retorna os registros do usuario, mais recente primeiro', async () => {
    const response = await t.api.get('/time-entries', tokenUserA);
    expect(response.status).toBe(200);

    expect(response.body).toHaveLength(2);
    expect(response.body[0].id).toBe(idRecente);
    expect(response.body[1].id).toBe(idAntigo);
  });

  it('isola dados entre usuarios: usuario B nao ve os registros do usuario A', async () => {
    const response = await t.api.get('/time-entries', tokenUserB);
    expect(response.status).toBe(200);

    expect(response.body).toHaveLength(0);
  });

  describe('rotas de escrita removidas', () => {
    // O cutover da v0.9 tirou essas rotas da tela, mas elas seguiram no ar: com
    // um token comum dava pra reescrever o horario de um registro com valor
    // vindo do cliente (sem motivo, sem rastro) e apagar registros. Era
    // exatamente o furo que a v0.9 existiu pra fechar. 404 = rota inexistente.
    it('POST /time-entries/toggle nao existe mais (404)', async () => {
      expect((await t.api.post('/time-entries/toggle', tokenUserA)).status).toBe(404);
    });

    it('PATCH /time-entries/:id nao existe mais (404)', async () => {
      const r = await t.api.patch(`/time-entries/${idAntigo}`, tokenUserA, {
        timestamp: '2020-01-01T00:00:00.000Z',
      });
      expect(r.status).toBe(404);
    });

    it('DELETE /time-entries/:id nao existe mais (404)', async () => {
      expect((await t.api.delete(`/time-entries/${idAntigo}`, tokenUserA)).status).toBe(404);
    });

    it('e os registros continuam no banco depois das tentativas', async () => {
      const response = await t.api.get('/time-entries', tokenUserA);
      expect(response.status).toBe(200);

      const ids = response.body.map((e: { id: string }) => e.id);
      expect(ids).toContain(idAntigo);
      expect(ids).toContain(idRecente);
    });

    it('nem para supervisor: a rota nao existe pra ninguem', async () => {
      await t.db.update(profiles).set({ role: 'SUPERVISOR' }).where(eq(profiles.id, idUserB));
      // O "login" de novo: um token novo, recem-assinado, para a mesma pessoa.
      const token = await t.chaves.assinar(idUserB);

      expect((await t.api.delete(`/time-entries/${idAntigo}`, token)).status).toBe(404);
    });
  });
});
