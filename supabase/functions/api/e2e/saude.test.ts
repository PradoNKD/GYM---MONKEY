// Teste-modelo do harness (porte de backend/test/health.e2e-spec.ts). Os
// demais arquivos desta pasta seguem o mesmo formato.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { montar } from '../teste/harness.ts';

describe('Health (e2e)', () => {
  let t: Awaited<ReturnType<typeof montar>>;

  beforeAll(async () => {
    t = await montar();
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('GET /health responde ok com o banco de pe', async () => {
    const r = await t.api.get('/health');

    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: 'ok', database: 'up' });
  });

  it('GET /health diz qual build esta no ar', async () => {
    const r = await t.api.get('/health');

    expect(typeof r.body.version).toBe('string');
    expect(r.body.version.length).toBeGreaterThan(0);
  });

  it('GET /sessions sem token -> 401, com toggle tambem', async () => {
    expect((await t.api.get('/sessions')).status).toBe(401);
    expect((await t.api.post('/sessions/toggle')).status).toBe(401);
  });

  it('o harness cria usuario com token valido', async () => {
    const u = await t.novoUsuario();
    const r = await t.api.get('/auth/me', u.token);

    expect(r.status).toBe(200);
    expect(r.body.id).toBe(u.id);
  });
});
