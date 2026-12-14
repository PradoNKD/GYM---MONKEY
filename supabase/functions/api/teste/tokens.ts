// Tokens como os do Supabase Auth, assinados com uma chave ES256 gerada na
// hora. O verificador de verdade (verificadorDoSupabase) e usado nos testes;
// so a origem da chave publica muda: JWKS local em vez do do projeto.

import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { verificadorDoSupabase } from '../auth.ts';

export const SUPABASE_URL_TESTE = 'https://projeto-teste.supabase.co';

type Opcoes = {
  aud?: string;
  iss?: string;
  /** Ex.: '1h', ou um instante (segundos) no passado para token vencido. */
  exp?: string | number;
};

async function parDeChaves() {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), alg: 'ES256', kid: 'chave-teste' };

  const assinar = (sub: string | undefined, opcoes: Opcoes = {}) => {
    const jwt = new SignJWT({ role: 'authenticated' })
      .setProtectedHeader({ alg: 'ES256', kid: 'chave-teste' })
      .setIssuer(opcoes.iss ?? `${SUPABASE_URL_TESTE}/auth/v1`)
      .setAudience(opcoes.aud ?? 'authenticated')
      .setIssuedAt()
      .setExpirationTime(opcoes.exp ?? '1h');

    if (sub !== undefined) jwt.setSubject(sub);
    return jwt.sign(privateKey);
  };

  return { jwk, assinar };
}

export async function chavesDeTeste() {
  const doProjeto = await parDeChaves();
  // Mesma kid, chave diferente: um token "do projeto" forjado por outra pessoa.
  const forjada = await parDeChaves();

  return {
    verificarToken: verificadorDoSupabase(
      SUPABASE_URL_TESTE,
      createLocalJWKSet({ keys: [doProjeto.jwk] }),
    ),
    assinar: doProjeto.assinar,
    assinarComOutraChave: forjada.assinar,
  };
}
