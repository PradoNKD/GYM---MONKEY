// Quem esta chamando: token do Supabase Auth + perfil no banco.
//
// O login e o cadastro saem da API (o front fala direto com o Supabase Auth);
// aqui so se confere o token que ele manda em `Authorization: Bearer`.
//
// O token e assinado pelo Auth com chave assimetrica, e a chave publica vem do
// JWKS do projeto -- a funcao nao guarda segredo nenhum. Nos testes o
// verificador e injetado com uma chave gerada na hora.
//
// O perfil e lido a cada requisicao, como fazia o JwtStrategy do Nest: se o
// supervisor desativar alguem, o token que a pessoa ja tinha para de valer na
// requisicao seguinte, sem esperar o token expirar.

import { eq } from 'drizzle-orm';
import { createMiddleware } from 'hono/factory';
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import type { Db } from '../_shared/db/conexao.ts';
import { profiles } from '../_shared/db/schema.ts';
import { Role } from '../_shared/regras/enums.ts';
import { erro } from './erros.ts';

export type VerificarToken = (token: string) => Promise<{ sub: string }>;

export type Usuario = typeof profiles.$inferSelect;

export type Ambiente = { Variables: { usuario: Usuario } };

/**
 * Confere assinatura, validade, emissor e audiencia. `aud = authenticated`
 * deixa de fora a chave anon e qualquer token que nao seja de uma pessoa
 * logada.
 */
export function verificadorDoSupabase(supabaseUrl: string, chaves?: JWTVerifyGetKey): VerificarToken {
  const emissor = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1`;
  const jwks = chaves ?? createRemoteJWKSet(new URL(`${emissor}/.well-known/jwks.json`));

  return async (token) => {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: emissor,
      audience: 'authenticated',
    });

    if (typeof payload.sub !== 'string' || !payload.sub) {
      throw new Error('token sem sub');
    }

    return { sub: payload.sub };
  };
}

/**
 * Exige token valido de alguem que tem perfil. NAO exige conta ativa: o
 * `/auth/me` precisa responder "pendente" para quem acabou de se cadastrar.
 * Toda outra rota usa `exigirContaAtiva` logo depois.
 */
export function exigirLogin(db: Db, verificar: VerificarToken) {
  return createMiddleware<Ambiente>(async (c, next) => {
    const cabecalho = c.req.header('Authorization') ?? '';
    const [tipo, token] = cabecalho.split(' ');

    if (tipo !== 'Bearer' || !token) throw erro(401);

    let sub: string;
    try {
      ({ sub } = await verificar(token));
    } catch {
      throw erro(401);
    }

    const [usuario] = await db.select().from(profiles).where(eq(profiles.id, sub)).limit(1);

    // Usuario do Auth sem perfil nao deveria existir (o gatilho do cadastro
    // cria os dois juntos), mas, se existir, nao entra.
    if (!usuario) throw erro(401);

    c.set('usuario', usuario);
    await next();
  });
}

export const exigirContaAtiva = createMiddleware<Ambiente>(async (c, next) => {
  // Mesma resposta do Nest: 401, para o front encerrar a sessao.
  if (!c.get('usuario').active) throw erro(401, 'Conta desativada');
  await next();
});

export const exigirSupervisor = createMiddleware<Ambiente>(async (c, next) => {
  if (c.get('usuario').role !== Role.SUPERVISOR) {
    throw erro(403, 'Acesso restrito a supervisores');
  }
  await next();
});

export const CONTA_PENDENTE =
  'Sua conta ainda nao foi liberada. Aguarde a aprovacao de um supervisor.';
