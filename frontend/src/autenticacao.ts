/**
 * Entrar, cadastrar e sair -- agora no Supabase Auth (Fase 0, passo 6).
 *
 * Este e o UNICO arquivo que conversa com o `supabase-js`. O resto do app so
 * ve quatro coisas: um token para mandar a API, e as tres acoes. Assim o
 * AuthContext e testado sem rede, trocando este modulo por um falso.
 *
 * O que muda em relacao ao Nest:
 * - login e cadastro nao passam mais pela nossa API: vao direto ao Auth;
 * - o token vale 1h e o `supabase-js` renova sozinho (antes eram 12h fixas);
 * - nome e papel da pessoa vem de `GET /auth/me`, chamado logo depois de
 *   entrar (ver AuthContext).
 *
 * As mensagens de erro sao as mesmas do Nest, para a tela nao mudar.
 */

import {
  createClient,
  isAuthApiError,
  isAuthRetryableFetchError,
  type AuthChangeEvent,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { ApiError, ErroDeRede } from "./api";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_CHAVE = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Onde o `supabase-js` guarda a sessao (access + refresh token). */
const CHAVE_DA_SESSAO = "gym-monkey.sessao";

export const MENSAGEM_CADASTRO =
  "Conta criada! Ela precisa ser liberada por um supervisor antes do primeiro acesso.";
const CREDENCIAIS_INVALIDAS = "E-mail ou senha invalidos";
const EMAIL_EM_USO = "Ja existe um usuario com este e-mail";
const SENHA_FRACA = "A senha precisa ter no minimo 8 caracteres, com letra e numero";
const MUITAS_TENTATIVAS = "Muitas tentativas. Aguarde um pouco e tente de novo.";

let cliente: SupabaseClient | null = null;

/**
 * Criado na primeira chamada, e nao na importacao: sem as variaveis de
 * ambiente (testes, build sem configurar) o `createClient` lanca, e isso nao
 * pode derrubar quem so importou o modulo.
 */
function supabase(): SupabaseClient {
  if (!cliente) {
    if (!SUPABASE_URL || !SUPABASE_CHAVE) {
      throw new Error(
        "Faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (ver frontend/.env.example)",
      );
    }
    cliente = createClient(SUPABASE_URL, SUPABASE_CHAVE, {
      auth: {
        storageKey: CHAVE_DA_SESSAO,
        persistSession: true,
        autoRefreshToken: true,
        // Nao ha login por link nem OAuth: nada a ler da URL.
        detectSessionInUrl: false,
      },
    });
  }
  return cliente;
}

/** Erro do Auth -> o mesmo tipo de erro que a API lanca, com texto em portugues. */
function traduzir(erro: unknown): Error {
  if (isAuthRetryableFetchError(erro)) {
    return new ErroDeRede(erro.message || "Falha de conexao");
  }
  if (!isAuthApiError(erro)) {
    return erro instanceof Error ? erro : new Error(String(erro));
  }

  switch (erro.code) {
    case "invalid_credentials":
      return new ApiError(CREDENCIAIS_INVALIDAS, 401);
    case "user_already_exists":
    case "email_exists":
      return new ApiError(EMAIL_EM_USO, 409);
    case "weak_password":
      return new ApiError(SENHA_FRACA, 400);
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return new ApiError(MUITAS_TENTATIVAS, 429);
    default:
      return new ApiError(erro.message, erro.status);
  }
}

/** Entra e devolve o token de acesso. */
export async function entrarComSenha(email: string, password: string): Promise<string> {
  const { data, error } = await supabase()
    .auth.signInWithPassword({ email, password })
    .catch((e: unknown) => ({ data: null, error: e }));

  if (error || !data?.session) throw traduzir(error);
  return data.session.access_token;
}

/**
 * Cria a conta. NAO deixa logado: a conta nasce pendente de aprovacao (quem
 * decide e o gatilho do banco, que ignora qualquer papel mandado aqui).
 *
 * Com a confirmacao de e-mail desligada, o Auth ja devolve uma sessao no
 * cadastro; ela e descartada na hora.
 */
export async function criarConta(name: string, email: string, password: string): Promise<void> {
  const { data, error } = await supabase()
    .auth.signUp({ email, password, options: { data: { name } } })
    .catch((e: unknown) => ({ data: null, error: e }));

  if (error) throw traduzir(error);
  if (data?.session) await sair();
}

/** Sai so deste aparelho. Nao depende de rede: limpa o que esta guardado aqui. */
export async function sair(): Promise<void> {
  await supabase().auth.signOut({ scope: "local" }).catch(() => {});
}

/**
 * O token de agora. Se o guardado ja venceu, o `supabase-js` renova antes de
 * responder -- e por isso a API pede o token aqui a cada chamada, em vez de
 * usar um copiado no estado da tela.
 */
export async function tokenAtual(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Avisa quando o Auth renova o token ou encerra a sessao sozinho (refresh
 * token recusado, por exemplo). Devolve a funcao que cancela o aviso.
 */
export function aoMudarSessao(
  callback: (evento: AuthChangeEvent, token: string | null) => void,
): () => void {
  const { data } = supabase().auth.onAuthStateChange((evento, sessao) => {
    callback(evento, sessao?.access_token ?? null);
  });
  return () => data.subscription.unsubscribe();
}
