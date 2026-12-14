import { ErroDeRede } from "./rede";
import { avisarSessaoExpirada, tokenDeAgora } from "./sessao";
import type {
  CatalogoDeConquistas,
  CatalogoDeExercicios,
  Correcao,
  ProgressaoDeExercicio,
  RegistroDeExercicios,
  Serie,
  UltimaVezDoExercicio,
  MapaDoAno,
  MetaSemanal,
  PaginaSessoes,
  RegistroTreinoEntrada,
  Role,
  SemanaFechada,
  Sessao,
  Usuario,
  UsuarioAdmin,
} from "./types";

/**
 * A API e a Edge Function `api` do projeto Supabase. `VITE_API_URL` continua
 * valendo para apontar para outro lugar (o proxy do modo mobile, por exemplo).
 *
 * Vazio conta como AUSENTE (`||`, e nao `??`): no GitHub Actions uma variavel
 * de repositorio que nao existe chega ao build como texto vazio. Com `??` o
 * endereco virava "" e o site publicado chamava a si mesmo -- `/auth/me` no
 * github.io, 404 em HTML. Foi o que quebrou o login logo depois do corte.
 */
export function urlDaApi(env: {
  VITE_API_URL?: string;
  VITE_SUPABASE_URL?: string;
}): string {
  if (env.VITE_API_URL) return env.VITE_API_URL;
  if (env.VITE_SUPABASE_URL) return `${env.VITE_SUPABASE_URL}/functions/v1/api`;
  return "http://localhost:3000";
}

const API_URL = urlDaApi(import.meta.env);

/**
 * Erro que o servidor RESPONDEU.
 *
 * Carrega o `status` porque quem decide se vale nova tentativa precisa
 * distinguir "o proxy ainda esta subindo a aplicacao" (502/503/504) de "o
 * servidor pensou e disse nao" (4xx). Sem o status, so restaria adivinhar pelo
 * texto da mensagem.
 */
class ApiError extends Error {
  // Campo declarado fora do construtor: o projeto usa `erasableSyntaxOnly`, que
  // proibe propriedade de parametro (`constructor(readonly status)`).
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token: tokenDaTela, headers, ...rest } = options;

  // Quem chama passa o token que tem no estado; o que vai na requisicao e o de
  // AGORA, renovado se o guardado ja venceu (o do Supabase vale 1h). Sem isso,
  // abrir o app depois de uma hora mandaria um token vencido e o 401 derrubaria
  // a sessao de quem ainda estava logado.
  const token = tokenDaTela ? ((await tokenDeAgora()) ?? tokenDaTela) : undefined;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...rest,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch (causa) {
    // `fetch` so rejeita quando nao houve resposta nenhuma: sem rede, DNS,
    // conexao cortada. Isso e categoria diferente de um erro que o servidor
    // respondeu, e a diferenca decide se vale insistir.
    throw new ErroDeRede(
      causa instanceof Error ? causa.message : "Falha de conexao",
    );
  }

  if (!response.ok) {
    // 401 numa rota que mandou cracha = o cracha foi recusado, e a sessao caiu.
    //
    // O `token &&` fica de guarda: uma chamada sem cracha que volte 401 nao e
    // sessao que expirou. (Era o caso do login no Nest; o login agora e no
    // Supabase Auth e nao passa por aqui.)
    if (response.status === 401 && token) {
      avisarSessaoExpirada();
    }

    const body = await response.json().catch(() => null);
    const message = body?.message ?? "Erro inesperado ao falar com o servidor";
    throw new ApiError(
      Array.isArray(message) ? message.join(", ") : message,
      response.status,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// A politica de nova tentativa NAO vive aqui. Ela e decisao de experiencia de
// uso -- quantas vezes insistir, quanto esperar, quando avisar que o servidor
// esta acordando -- e depende de qual tela esta esperando. Esta camada so
// classifica a falha (ErroDeRede contra ApiError com status) e deixa quem chamou
// decidir. Ver rede.ts e o `carregar` do PontoScreen.

// Login e cadastro sairam daqui: vao direto ao Supabase Auth (autenticacao.ts).

/**
 * Quem e a pessoa do token: nome e papel. O Nest devolvia isso no login; agora
 * e esta chamada, logo depois de entrar. Conta ainda nao aprovada recebe 403
 * com o aviso de pendente.
 */
export function buscarEu(token: string) {
  return request<Usuario>("/auth/me", { token });
}

// --- Sessoes de treino ---
// Substituem /time-entries: o servidor pareia, classifica e agrega. As rotas
// antigas continuam no ar como auditoria, mas a tela nao as usa mais.

export function buscarSessoes(
  token: string,
  opcoes: { cursor?: string; limite?: number } = {},
) {
  const params = new URLSearchParams();
  if (opcoes.cursor) params.set("cursor", opcoes.cursor);
  if (opcoes.limite) params.set("limite", String(opcoes.limite));
  const query = params.toString();

  return request<PaginaSessoes>(`/sessions${query ? `?${query}` : ""}`, { token });
}

/** Comeca ou finaliza o treino. Nao manda horario: quem marca e o servidor. */
export function alternarTreino(token: string) {
  return request<Sessao>("/sessions/toggle", {
    method: "POST",
    token,
  });
}

/**
 * Corrige os horarios de uma sessao. O motivo e obrigatorio porque toda
 * correcao fica registrada na auditoria com autor e antes/depois.
 */
export function corrigirSessao(
  token: string,
  id: string,
  dados: { startedAt?: string; endedAt?: string; reason: string },
) {
  return request<Sessao>(`/sessions/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(dados),
  });
}

/**
 * Registro do treino (Fase A). Rota separada da correcao de horario: rotulo e
 * nota nao entram em contagem nenhuma, entao editar e livre e nao consome a
 * unica correcao da sessao.
 */
export function anotarSessao(
  token: string,
  id: string,
  dados: RegistroTreinoEntrada,
) {
  return request<Sessao>(`/sessions/${id}/registro`, {
    method: "PATCH",
    token,
    body: JSON.stringify(dados),
  });
}

export function buscarCorrecoes(token: string, id: string) {
  return request<Correcao[]>(`/sessions/${id}/corrections`, { token });
}

// --- Meta semanal ---

/**
 * Troca a meta. A resposta traz a meta EM VIGOR (que nao muda agora) e a
 * agendada: a nova so vale a partir da semana seguinte, para ninguem baixar a
 * meta no domingo a noite depois de ver quantos treinos deu.
 */
export function alterarMeta(token: string, meta: number) {
  return request<Pick<MetaSemanal, "meta" | "metaAgendada">>("/sessions/meta", {
    method: "PUT",
    token,
    body: JSON.stringify({ meta }),
  });
}

/** Grade de dias treinados. Carregada uma vez, fora da paginacao do historico. */
export function buscarMapa(token: string) {
  return request<MapaDoAno>("/sessions/mapa", { token });
}

// --- Conquistas ---

export function buscarConquistas(token: string) {
  return request<CatalogoDeConquistas>("/sessions/conquistas", { token });
}

/** "Ja vi a festa". Sem isto a tela comemoraria o mesmo marco toda visita. */
export function marcarConquistasVistas(token: string) {
  return request<{ marcadas: number }>("/sessions/conquistas/vistas", {
    method: "POST",
    token,
  });
}

export function buscarSemanas(token: string) {
  return request<SemanaFechada[]>("/sessions/semanas", { token });
}

// --- Painel de supervisor ---

export function listarUsuarios(token: string) {
  return request<UsuarioAdmin[]>("/users", { token });
}

export function atualizarUsuario(
  token: string,
  id: string,
  data: { active?: boolean; role?: Role },
) {
  return request<UsuarioAdmin>(`/users/${id}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(data),
  });
}

export { ApiError, ErroDeRede };

// --- Exercicios e series (Fase B) ---
//
// Rotas separadas das de sessao pelo mesmo motivo da Fase A: isto e anotacao,
// nao contagem. Serie e carga nao decidem streak nem meta, entao editar e
// livre e nao consome a correcao da sessao.

/** O catalogo da pessoa, mais usados primeiro. Alimenta o autocompletar. */
export function buscarExercicios(token: string) {
  return request<CatalogoDeExercicios>("/exercicios", { token });
}

export function buscarExerciciosDoTreino(token: string, sessionId: string) {
  return request<RegistroDeExercicios>(`/exercicios/treino/${sessionId}`, { token });
}

/**
 * Manda a lista INTEIRA de series daquele exercicio no treino.
 *
 * PUT porque e idempotente: repetir a chamada nao duplica. Na academia, com
 * sinal ruim, isso e o que separa "salvou duas vezes" de "registrou oito
 * series em vez de quatro". Lista vazia apaga o exercicio do treino.
 */
export function salvarSeries(
  token: string,
  sessionId: string,
  exercicio: string,
  series: Serie[],
) {
  return request<RegistroDeExercicios>(`/exercicios/treino/${sessionId}`, {
    method: "PUT",
    token,
    body: JSON.stringify({ exercicio, series }),
  });
}

export function removerExercicioDoTreino(
  token: string,
  sessionId: string,
  exerciseId: string,
) {
  return request<RegistroDeExercicios>(
    `/exercicios/treino/${sessionId}/${exerciseId}`,
    { method: "DELETE", token },
  );
}

export function buscarProgressao(token: string, exerciseId: string) {
  return request<ProgressaoDeExercicio>(`/exercicios/${exerciseId}/progressao`, {
    token,
  });
}

/**
 * O que foi feito da ultima vez. `ignorar` e o treino em andamento: sem ele, a
 * sugestao viraria espelho do que acabou de ser digitado hoje.
 */
export function buscarUltimaVez(
  token: string,
  exerciseId: string,
  ignorar?: string,
) {
  const query = ignorar ? `?ignorar=${encodeURIComponent(ignorar)}` : "";

  return request<UltimaVezDoExercicio>(
    `/exercicios/${exerciseId}/ultima-vez${query}`,
    { token },
  );
}
