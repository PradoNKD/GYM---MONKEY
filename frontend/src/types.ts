export type TipoRegistro = "CHECK_IN" | "CHECK_OUT";

export type Role = "USER" | "SUPERVISOR";

export interface Registro {
  id: string;
  type: TipoRegistro;
  timestamp: string;
  userId: string;
}

export interface Usuario {
  id: string;
  name: string;
  email: string;
  role: Role;
}

// Resposta do cadastro: a conta entra pendente de aprovacao, sem token.
// Montada pelo AuthContext (o cadastro agora e no Supabase Auth).
export interface RegisterResponse {
  status: "pending_approval";
  message: string;
}

// Usuario como o painel de supervisor enxerga (inclui active).
export interface UsuarioAdmin {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: string;
}

// --- Sessoes de treino (v0.9) ---
// O servidor e a fonte da verdade: ele classifica a sessao e ja entrega streak
// e resumo da semana calculados, no fuso do usuario.

export type StatusSessao = "OPEN" | "COMPLETED" | "SHORT" | "AUTO_CLOSED";

/**
 * O que a pessoa treinou (registro Fase A). Lista curta de proposito: e um
 * rotulo para ela se reconhecer no historico, nao um catalogo de exercicios.
 * Espelha o enum do servidor, como `StatusSessao` ja faz.
 */
export type TipoTreino =
  | "PEITO"
  | "COSTAS"
  | "PERNAS"
  | "OMBROS"
  | "BRACOS"
  | "ABDOMEN"
  | "CARDIO"
  | "CORPO_INTEIRO"
  | "OUTRO";

/**
 * O que a tela manda ao anotar um treino. Campo ausente NAO mexe no que ja
 * estava; `null` limpa. E o que impede salvar so o esforco e apagar a nota.
 */
export interface RegistroTreinoEntrada {
  workoutTypes?: TipoTreino[] | null;
  effort?: number | null;
  note?: string | null;
}

export interface Sessao {
  id: string;
  startedAt: string;
  endedAt: string | null;
  durationMin: number | null;
  status: StatusSessao;
  source: string;
  /** Dia (YYYY-MM-DD) ja resolvido no fuso do usuario pelo servidor. */
  dayKey: string;
  /** Se entra nas contagens. Vem pronto pra tela nao reimplementar a regra. */
  contavel: boolean;
  /**
   * Se o lapis de correcao deve aparecer. Falso em treino em andamento e em
   * treino que ja gastou a sua correcao (sao uma por sessao). Tambem vem do
   * servidor: e a mesma regra que ele aplica no PATCH.
   */
  corrigivel: boolean;

  // --- Registro Fase A ---
  // Sempre presentes (lista vazia / nulos), nunca ausentes: a tela nao trata
  // "campo que as vezes vem".
  workoutTypes: TipoTreino[];
  /** Esforco percebido de 1 a 5. */
  effort: number | null;
  note: string | null;
}

/** CONGELADA so existe em semana fechada antes do fim do congelamento (2026-12-03). */
export type StatusSemana = "CUMPRIDA" | "CONGELADA" | "PERDIDA";

/**
 * Meta semanal e sequencia de SEMANAS (v1.0). Passa a ser o numero principal
 * da home: a streak diaria pune o descanso, porque so sobrevive treinando
 * todo dia. Tudo aqui vem calculado do servidor, no fuso da pessoa.
 */
export interface MetaSemanal {
  semana: { inicio: string; fim: string };
  meta: number;
  treinos: number;
  faltam: number;
  cumprida: boolean;
  /** Semanas seguidas batendo a meta. Semana que nao bate zera. */
  streakSemanas: number;
  /** Meta nova ja escolhida, que passa a valer na semana informada. */
  metaAgendada: { meta: number; validaDe: string } | null;
  /** Quatro semanas ou mais sem treino: a tela troca o tom, sem cobranca. */
  recomeco: boolean;
  limites: { metaMin: number; metaMax: number };
}

export interface SemanaFechada {
  semanaInicio: string;
  semanaFim: string;
  meta: number;
  treinos: number;
  status: StatusSemana;
  /** Legado: so pode ser verdadeiro em semana fechada antes de 2026-12-03. */
  reparo: boolean;
  /** Legado: so pode ser verdadeiro em semana fechada antes de 2026-12-03. */
  congelamentoUsado: boolean;
  streakDepois: number;
}

export type TipoDeConquista = "MARCO" | "RECORDE";

/** Uma conquista recem-desbloqueada, pronta para a tela comemorar. */
export interface ConquistaNova {
  code: string;
  kind: TipoDeConquista;
  nome: string;
  descricao: string | null;
  unidade: string | null;
  valor: number | null;
  em: string;
}

export interface ResumoDeConquistas {
  /** Ainda nao comemoradas. A tela faz a festa e avisa o servidor. */
  novas: ConquistaNova[];
  /** Quantos marcos ja conquistou. */
  total: number;
  /** O proximo degrau. Nulo quando a pessoa ja pegou todos. */
  proximo: { code: string; nome: string; progresso: number; alvo: number } | null;
}

export interface CatalogoDeConquistas {
  marcos: {
    code: string;
    nome: string;
    descricao: string;
    conquistado: boolean;
    em: string | null;
  }[];
  recordes: {
    code: string;
    nome: string;
    unidade: string;
    valor: number;
    em: string | null;
  }[];
}

export interface ResumoSessoes {
  emAndamento: Sessao | null;
  /** Streak diaria atual. Continua existindo, mas nao e mais o destaque. */
  streak: number;
  /** Melhor sequencia de dias ja feita: comemora o feito em vez de cobrar. */
  recordeDiario: number;
  semana: { treinos: number; minutos: number };
  meta: MetaSemanal;
  conquistas: ResumoDeConquistas;
  /** Marco temporal em que recomecar custa menos. Nulo na maioria dos dias. */
  freshStart: "ANO" | "MES" | null;
  regras: {
    duracaoMinimaMin: number;
    /** Limites do registro, para a tela nao repetir os numeros do servidor. */
    registro: {
      tiposMax: number;
      esforcoMin: number;
      esforcoMax: number;
      notaMax: number;
    };
  };
}

export interface PaginaSessoes {
  itens: Sessao[];
  proximoCursor: string | null;
  resumo: ResumoSessoes;
}

/** Um dia com treino contavel, para a grade do ano. */
export interface DiaDoMapa {
  dia: string;
  treinos: number;
  minutos: number;
}

/**
 * Mapa dos dias treinados. Vem so com os dias QUE TIVERAM treino: ausencia e
 * fundo neutro na tela, nao dado.
 */
export interface MapaDoAno {
  /** Segunda-feira da primeira semana exibida. */
  inicio: string;
  /** Hoje, no fuso da pessoa. Dia que nao aconteceu nao e dia sem treino. */
  fim: string;
  dias: DiaDoMapa[];
  total: { dias: number; treinos: number; minutos: number };
}

export interface Correcao {
  id: string;
  reason: string;
  createdAt: string;
  authorId: string | null;
}

// --- Registro de treino, Fase B: exercicios, series e progressao ---

/**
 * Tipo de serie (Fase 1). Aquecimento fica fora de volume, progressao e
 * recorde -- prepara o corpo, nao mede evolucao.
 */
export type TipoDeSerie = "AQUECIMENTO" | "NORMAL" | "DROP" | "FALHA";

/** Uma serie. `pesoG` em GRAMAS, e `null` quer dizer peso do corpo, nao zero. */
export interface Serie {
  reps: number;
  pesoG: number | null;
  tipo: TipoDeSerie;
  /**
   * O check da serie. So serie feita conta; a sem check e plano e e descartada
   * pelo servidor ao finalizar o treino.
   */
  feita: boolean;
}

/** Um exercicio do catalogo da pessoa. O catalogo se constroi do uso. */
export interface Exercicio {
  id: string;
  nome: string;
  /** Quantas series ja foram registradas. Ordena o autocompletar. */
  series: number;
}

export interface ExercicioDoTreino {
  id: string;
  nome: string;
  series: Serie[];
}

export interface RegistroDeExercicios {
  exercicios: ExercicioDoTreino[];
}

export interface CatalogoDeExercicios {
  exercicios: Exercicio[];
}

/** Um ponto do grafico: um dia. */
export interface PontoDaProgressao {
  dia: string;
  /** Maior carga do dia, em gramas. `null` se so houve peso do corpo. */
  cargaMaxG: number | null;
  volumeG: number;
  series: number;
}

export interface ProgressaoDeExercicio {
  exercicio: { id: string; nome: string };
  pontos: PontoDaProgressao[];
  recorde: { dia: string; pesoG: number } | null;
}

/** O que foi feito da ultima vez -- a base do "repetir". */
export interface UltimaVezDoExercicio {
  dia: string | null;
  series: Serie[];
}
