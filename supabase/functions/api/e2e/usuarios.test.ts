// Porte de backend/test/users.e2e-spec.ts (painel do supervisor).
//
// O cadastro e o login sairam da API (Supabase Auth, no front): quem "se
// registra" aqui e criado pelo harness como o Auth cria (auth.users -> gatilho
// -> perfil), e o token vem assinado junto. "Conseguir logar" vira "o token
// passa a valer" (GET /auth/me 200). Ficaram de fora os casos que so
// exercitavam o POST /auth/register.

import { afterAll, beforeAll, describe, it } from '@std/testing/bdd';
import { expect } from '@std/expect';
import { eq, sql } from 'drizzle-orm';
import { profiles } from '../../_shared/db/schema.ts';
import type { Role } from '../../_shared/regras/enums.ts';
import { montar } from '../teste/harness.ts';

describe('Users / painel de supervisor (e2e)', () => {
  let t: Awaited<ReturnType<typeof montar>>;

  beforeAll(async () => {
    t = await montar();
  });

  afterAll(async () => {
    await t.fechar();
  });

  function emailUnico(prefixo: string) {
    return `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  }

  /** Quem acabou de se cadastrar: USER e inativo, como o gatilho deixa. */
  const registrar = (email: string) => t.novoUsuario({ nome: 'Fulano', email, ativo: false, papel: 'USER' });

  async function definir(id: string, data: { active?: boolean; role?: Role }) {
    await t.db.update(profiles).set(data).where(eq(profiles.id, id));
  }

  /** Registra e ja deixa com o acesso pedido (o "definir" logo depois do "registrar"). */
  const comAcesso = (prefixo: string, papel: Role) =>
    t.novoUsuario({ nome: 'Fulano', email: emailUnico(prefixo), ativo: true, papel });

  it('exige autenticacao em GET /users (401 sem token)', async () => {
    expect((await t.api.get('/users')).status).toBe(401);
  });

  it('um usuario comum (ativo) nao acessa o painel: GET /users -> 403', async () => {
    const comum = await comAcesso('comum', 'USER');

    expect((await t.api.get('/users', comum.token)).status).toBe(403);
  });

  it('supervisor lista os usuarios (sem passwordHash)', async () => {
    const supEmail = emailUnico('sup-lista');
    const sup = await t.novoUsuario({ nome: 'Fulano', email: supEmail, ativo: true, papel: 'SUPERVISOR' });

    const response = await t.api.get('/users', sup.token);
    expect(response.status).toBe(200);

    expect(Array.isArray(response.body)).toBe(true);
    const eu = response.body.find((u: { email: string }) => u.email === supEmail.toLowerCase());
    expect(eu).toMatchObject({ role: 'SUPERVISOR', active: true });
    expect(eu).not.toHaveProperty('passwordHash');
  });

  it('supervisor aprova (ativa) uma conta pendente, que passa a conseguir logar', async () => {
    const sup = await comAcesso('sup-aprova', 'SUPERVISOR');

    const novo = await registrar(emailUnico('pendente'));

    // antes de aprovar, nao entra (o /auth/me e o "login" da API agora)
    expect((await t.api.get('/auth/me', novo.token)).status).toBe(403);

    // supervisor aprova
    expect((await t.api.patch(`/users/${novo.id}`, sup.token, { active: true })).status).toBe(200);

    // agora entra
    expect((await t.api.get('/auth/me', novo.token)).status).toBe(200);
  });

  it('supervisor desativa uma conta e o token que ela tinha para de valer', async () => {
    const sup = await comAcesso('sup-desativa', 'SUPERVISOR');

    const alvo = await registrar(emailUnico('alvo'));
    await definir(alvo.id, { active: true });
    const alvoToken = alvo.token;

    // com a conta ativa, o token funciona
    expect((await t.api.get('/time-entries', alvoToken)).status).toBe(200);

    // supervisor desativa
    expect((await t.api.patch(`/users/${alvo.id}`, sup.token, { active: false })).status).toBe(200);

    // o token que o alvo ja tinha deixa de valer
    expect((await t.api.get('/time-entries', alvoToken)).status).toBe(401);
  });

  it('supervisor nao pode desativar a propria conta (anti-lockout) -> 403', async () => {
    const eu = await comAcesso('sup-self', 'SUPERVISOR');

    expect((await t.api.patch(`/users/${eu.id}`, eu.token, { active: false })).status).toBe(403);
  });

  it('PATCH em id inexistente (UUID valido) -> 404', async () => {
    const sup = await comAcesso('sup-404', 'SUPERVISOR');

    const r = await t.api.patch('/users/00000000-0000-0000-0000-000000000000', sup.token, { active: true });
    expect(r.status).toBe(404);
  });

  it('PATCH com id que nao e UUID -> 400', async () => {
    const sup = await comAcesso('sup-uuid', 'SUPERVISOR');

    expect((await t.api.patch('/users/nao-e-uuid', sup.token, { active: true })).status).toBe(400);
  });

  it('PATCH rejeita role invalido -> 400', async () => {
    const sup = await comAcesso('sup-role', 'SUPERVISOR');
    const alvo = await registrar(emailUnico('alvo-role'));

    expect((await t.api.patch(`/users/${alvo.id}`, sup.token, { role: 'ADMIN' })).status).toBe(400);
  });

  it('cadastro comum sempre nasce USER e inativo (defesa em profundidade)', async () => {
    // Aqui nao da para usar o novoUsuario(), que aprova e define o papel logo
    // depois: o cadastro e so a linha em auth.users, e o perfil sai do gatilho.
    const email = emailUnico('nasce-comum');
    const id = crypto.randomUUID();
    await t.db.execute(sql`
      insert into auth.users (id, email, raw_user_meta_data)
      values (${id}, ${email}, ${JSON.stringify({ name: 'Fulano' })}::jsonb)
    `);
    const [novo] = await t.db.select().from(profiles).where(eq(profiles.id, id));

    expect(novo).toMatchObject({ role: 'USER', active: false });
  });

  // Substitui "cadastro nao deixa auto-promover" do Nest, que testava o corpo
  // do POST /auth/register. No Supabase o cliente manda o que quiser em
  // options.data (vira raw_user_meta_data); o gatilho so pode ler o nome.
  it('cadastro nao deixa auto-promover: role/active nos metadados sao ignorados', async () => {
    const email = emailUnico('auto-promover');
    const id = crypto.randomUUID();
    const metadados = { name: 'Espertinho', role: 'SUPERVISOR', active: true };
    await t.db.execute(sql`
      insert into auth.users (id, email, raw_user_meta_data)
      values (${id}, ${email}, ${JSON.stringify(metadados)}::jsonb)
    `);
    const [novo] = await t.db.select().from(profiles).where(eq(profiles.id, id));

    expect(novo).toMatchObject({ name: 'Espertinho', role: 'USER', active: false });
  });

  it('usuario comum nao pode alterar contas: PATCH /users/:id -> 403', async () => {
    const comum = await comAcesso('comum-patch', 'USER');

    const alvo = await registrar(emailUnico('alvo-patch'));

    expect((await t.api.patch(`/users/${alvo.id}`, comum.token, { active: true })).status).toBe(403);
  });

  it('supervisor rebaixado perde acesso ao painel na requisicao seguinte -> 403', async () => {
    const sup = await comAcesso('sup-demote', 'SUPERVISOR');

    // enquanto e supervisor, acessa o painel
    expect((await t.api.get('/users', sup.token)).status).toBe(200);

    // rebaixado no banco (o role NAO vem do token, vem do banco a cada request)
    await definir(sup.id, { role: 'USER' });

    // o mesmo token ja nao serve mais pro painel
    expect((await t.api.get('/users', sup.token)).status).toBe(403);
  });

  it('supervisor nao pode rebaixar a propria conta (anti-lockout) -> 403', async () => {
    const eu = await comAcesso('sup-selfdemote', 'SUPERVISOR');

    expect((await t.api.patch(`/users/${eu.id}`, eu.token, { role: 'USER' })).status).toBe(403);
  });
});
