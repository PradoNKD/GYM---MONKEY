import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { conectar } from '../_shared/db/conexao.ts';
import { profiles } from '../_shared/db/schema.ts';
import { criarApp } from './app.ts';
import { type Ambiente, CONTA_PENDENTE, exigirContaAtiva, exigirLogin, exigirSupervisor } from './auth.ts';
import { tratarErro } from './erros.ts';
import { criarUsuario, prepararBanco } from './teste/banco.ts';
import { chavesDeTeste } from './teste/tokens.ts';

const FRONT = 'http://localhost:5173';

describe('api', () => {
  let banco: Awaited<ReturnType<typeof prepararBanco>>;
  let chaves: Awaited<ReturnType<typeof chavesDeTeste>>;
  let app: ReturnType<typeof criarApp>;

  beforeAll(async () => {
    banco = await prepararBanco();
    chaves = await chavesDeTeste();
    app = criarApp({
      db: banco.db,
      verificarToken: chaves.verificarToken,
      frontendUrl: FRONT,
      versao: 'abc1234',
    });
  });

  afterAll(async () => {
    await banco.fechar();
  });

  const comToken = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

  describe('GET /api/health', () => {
    it('confere o banco e diz a versao', async () => {
      const res = await app.request('/api/health');

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ status: 'ok', database: 'up', version: 'abc1234' });
    });

    it('banco fora do ar da 503', async () => {
      const semBanco = conectar('postgres://ninguem:nada@127.0.0.1:1/nenhum');
      const appSemBanco = criarApp({
        db: semBanco.db,
        verificarToken: chaves.verificarToken,
        frontendUrl: FRONT,
        versao: 'abc1234',
      });

      const res = await appSemBanco.request('/api/health');

      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ status: 'error', database: 'down' });
      await semBanco.fechar();
    });

    it('libera o front no CORS', async () => {
      const res = await app.request('/api/health', { headers: { Origin: FRONT } });

      expect(res.headers.get('Access-Control-Allow-Origin')).toBe(FRONT);
    });
  });

  it('rota que nao existe da 404 no formato do Nest', async () => {
    const res = await app.request('/api/nao-existe');

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      statusCode: 404,
      message: 'Cannot GET /api/nao-existe',
      error: 'Not Found',
    });
  });

  describe('GET /api/auth/me', () => {
    it('devolve quem esta logado', async () => {
      const id = await criarUsuario(banco.db, { nome: 'Ana', email: 'ana@exemplo.com' });

      const res = await app.request('/api/auth/me', comToken(await chaves.assinar(id)));

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ id, name: 'Ana', email: 'ana@exemplo.com', role: 'USER' });
    });

    it('conta ainda nao aprovada recebe 403 com o aviso', async () => {
      const id = await criarUsuario(banco.db, { nome: 'Nova', email: 'nova@exemplo.com', ativo: false });

      const res = await app.request('/api/auth/me', comToken(await chaves.assinar(id)));

      expect(res.status).toBe(403);
      expect((await res.json()).message).toBe(CONTA_PENDENTE);
    });

    it('sem token da 401 no formato que o front entende', async () => {
      const res = await app.request('/api/auth/me');

      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ statusCode: 401, message: 'Unauthorized' });
    });

    it('recusa todo token que nao seja de uma pessoa logada neste projeto', async () => {
      const id = await criarUsuario(banco.db, { nome: 'Bia', email: 'bia@exemplo.com' });
      const umaHoraAtras = Math.floor(Date.now() / 1000) - 3600;

      const recusados = {
        'esquema errado': { headers: { Authorization: `Token ${await chaves.assinar(id)}` } },
        'lixo': comToken('nao-e-um-jwt'),
        'assinado por outra chave': comToken(await chaves.assinarComOutraChave(id)),
        'vencido': comToken(await chaves.assinar(id, { exp: umaHoraAtras })),
        'de outro projeto': comToken(await chaves.assinar(id, { iss: 'https://outro.supabase.co/auth/v1' })),
        'chave anon (aud errado)': comToken(await chaves.assinar(id, { aud: 'anon' })),
        'sem sub': comToken(await chaves.assinar(undefined)),
        'de quem nao tem perfil': comToken(await chaves.assinar(crypto.randomUUID())),
      };

      for (const [caso, init] of Object.entries(recusados)) {
        const res = await app.request('/api/auth/me', init);
        expect({ caso, status: res.status }).toEqual({ caso, status: 401 });
      }
    });
  });

  describe('travas das rotas', () => {
    // As rotas de verdade chegam nos passos 5c e 5d; aqui as travas sao
    // montadas num app de mentira, do mesmo jeito que elas vao usar.
    let travas: Hono<Ambiente>;

    beforeAll(() => {
      travas = new Hono<Ambiente>();
      travas.onError(tratarErro);
      const logado = exigirLogin(banco.db, chaves.verificarToken);
      travas.get('/ativa', logado, exigirContaAtiva, (c) => c.text('ok'));
      travas.get('/supervisor', logado, exigirContaAtiva, exigirSupervisor, (c) => c.text('ok'));
    });

    it('conta desativada perde o acesso na hora, mesmo com token valido', async () => {
      const id = await criarUsuario(banco.db, { nome: 'Caio', email: 'caio@exemplo.com' });
      const token = await chaves.assinar(id);

      expect((await travas.request('/ativa', comToken(token))).status).toBe(200);

      await banco.db.update(profiles).set({ active: false }).where(eq(profiles.id, id));

      const res = await travas.request('/ativa', comToken(token));
      expect(res.status).toBe(401);
      expect((await res.json()).message).toBe('Conta desativada');
    });

    it('rota de supervisor recusa usuario comum e aceita supervisor', async () => {
      const comum = await criarUsuario(banco.db, { nome: 'Davi', email: 'davi@exemplo.com' });
      const sup = await criarUsuario(banco.db, {
        nome: 'Eva',
        email: 'eva@exemplo.com',
        papel: 'SUPERVISOR',
      });

      const negado = await travas.request('/supervisor', comToken(await chaves.assinar(comum)));
      expect(negado.status).toBe(403);
      expect((await negado.json()).message).toBe('Acesso restrito a supervisores');

      expect((await travas.request('/supervisor', comToken(await chaves.assinar(sup)))).status).toBe(200);
    });
  });
});
