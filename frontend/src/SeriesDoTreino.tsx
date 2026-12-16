import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronRight, Copy, Plus, Trash2, X } from "lucide-react";
import { lerPeso, pesoParaCampo, resumoDasSeries } from "./pesos";
import { resumoDoExercicio, seloDaSerie, textoDaAnterior, TIPOS } from "./series";
import type { Exercicio, ExercicioDoTreino, Serie, TipoDeSerie } from "./types";

/**
 * Registro de exercicios e series -- a Fase B, com o modelo do Hevy da Fase 1.
 *
 * O contexto manda em cada decisao daqui: a pessoa esta **na academia, entre
 * duas series, com a mao suada e o celular numa mao so**. Se registrar uma
 * serie custar mais que alguns toques, o diario e abandonado em duas semanas.
 * Por isso:
 *
 * - Aparece com o treino **aberto**, e nao no check-out. Ninguem lembra cinco
 *   exercicios com quatro series de memoria ao sair da academia.
 * - **Repetir e a norma.** Quase todo treino refaz o anterior com a mesma carga
 *   ou perto dela, entao existe um botao que traz tudo de uma vez, e a coluna
 *   ANTERIOR mostra, linha a linha, o que foi feito da ultima vez.
 * - Serie nova **nasce com os valores da anterior**: 4x10 com 40kg e digitar
 *   uma vez e tocar "+" tres vezes.
 * - Campo de carga vazio e **peso do corpo**, nao erro -- barra fixa e agachamento
 *   livre precisam existir sem inventar um numero.
 * - Com o treino aberto, cada serie tem um **check**. Marcar salva na hora (e o
 *   gesto de "terminei esta serie"), e so serie marcada conta. A sem check e
 *   descartada ao finalizar, com aviso antes (decisao de 2026-12-16).
 */

/** O degrau minimo para o Safari do iOS nao dar zoom ao focar o campo. */
const CLASSE_CAMPO = "serie-campo";

/**
 * Serie com identidade propria, so enquanto se edita.
 *
 * Existe para a linha ser chaveada por algo estavel. Com `key={indice}`, remover
 * a segunda de tres series faz o React reaproveitar os componentes e o campo de
 * carga passa a mostrar o texto do vizinho -- o id resolve isso na raiz, em vez
 * de exigir um efeito corrigindo depois.
 */
type SerieLocal = Serie & {
  _id: string;
  /**
   * O servidor ja conhece esta serie: ela veio dele ou foi numa gravacao do
   * check. Serie conhecida e sem check entra no aviso de descarte e e apagada
   * ao finalizar; a que nunca saiu da tela, nao.
   */
  _enviada: boolean;
};

let sequencia = 0;
const novoId = () => `s${++sequencia}`;
const comId = (series: Serie[], enviada: boolean): SerieLocal[] =>
  series.map((s) => ({ ...s, _id: novoId(), _enviada: enviada }));

/** O que sobra do treino depois que o finalizar descartou as series sem check. */
const semAsDescartadas = (series: SerieLocal[]) =>
  series.filter((s) => s.feita || !s._enviada);

/**
 * Tira a identidade local: o servidor nao tem o que fazer com ela.
 *
 * Sem check na tela (depois do check-out), toda serie vai como feita, que e o
 * que a tela mostra. As que o finalizar descartou ja sairam da lista no
 * check-out (`semAsDescartadas`); o que sobra sem check e serie que nunca saiu
 * da tela, de quem anota tudo e so toca em Salvar no fim. Mandada como nao
 * feita, o servidor a descartaria em silencio, e o exercicio sumiria ao tocar
 * em Salvar.
 */
const semId = (series: SerieLocal[], comCheck: boolean): Serie[] =>
  series.map((s) => ({
    reps: s.reps,
    pesoG: s.pesoG,
    tipo: s.tipo,
    feita: comCheck ? s.feita : true,
  }));

/** Serie sem repeticao nao pode ir ao servidor (reps de 1 a 200). */
const todasValidas = (series: Serie[]) => series.every((s) => s.reps > 0);

function LinhaDaSerie({
  indice,
  selo,
  serie,
  anterior,
  comCheck,
  onMudar,
  onCopiarAnterior,
  onMarcar,
  onRemover,
  autoFoco,
}: {
  indice: number;
  selo: string;
  serie: Serie;
  /** A mesma linha da ultima vez em que o exercicio foi feito. */
  anterior: Serie | undefined;
  comCheck: boolean;
  onMudar: (s: Serie) => void;
  onCopiarAnterior: () => void;
  onMarcar: () => void;
  onRemover: () => void;
  autoFoco: boolean;
}) {
  // O texto e a fonte enquanto se digita: guardar so o numero faria "42,"
  // virar "42" no meio da digitacao, apagando a virgula sob os dedos.
  //
  // Nao ha efeito sincronizando isto com a prop, e nao precisa haver: cada
  // serie tem id proprio e a linha e chaveada por ele, entao trocar a lista
  // (o "repetir", ou copiar a ANTERIOR) monta componentes novos em vez de
  // reaproveitar os antigos com texto velho dentro.
  const [peso, setPeso] = useState(() => pesoParaCampo(serie.pesoG));
  const campoReps = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFoco) campoReps.current?.focus();
  }, [autoFoco]);

  const pesoInvalido = lerPeso(peso) === undefined;
  const n = indice + 1;
  const feita = comCheck && serie.feita;

  return (
    <li className={`serie-linha ${feita ? "serie-linha--feita" : ""}`}>
      {/* Selo e seletor sao o mesmo alvo: o select nativo fica invisivel por
          cima do selo, entao um toque abre a roleta do proprio celular -- sem
          menu nosso para desenhar nem para errar o dedo. */}
      <label className={`serie-tipo serie-tipo--${serie.tipo.toLowerCase()}`}>
        <span className="serie-selo" aria-hidden="true">
          {selo}
        </span>
        <select
          className="serie-tipo-campo"
          value={serie.tipo}
          onChange={(e) => onMudar({ ...serie, tipo: e.target.value as TipoDeSerie })}
          aria-label={`Tipo da série ${n}`}
        >
          {TIPOS.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.nome}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        className="serie-anterior"
        disabled={!anterior}
        onClick={onCopiarAnterior}
        aria-label={
          anterior
            ? `Usar a série ${n} da última vez: ${textoDaAnterior(anterior)}`
            : `Série ${n} sem registro anterior`
        }
      >
        {anterior ? textoDaAnterior(anterior) : "—"}
      </button>

      <label className="serie-campo-rotulo">
        <span className="sr-only">Carga da série {n}, em quilos</span>
        <input
          className={`${CLASSE_CAMPO} ${pesoInvalido ? "serie-campo--erro" : ""}`}
          // `text` e nao `number`: com `number` o teclado do iOS nao oferece
          // virgula, e e assim que se digita 42,5 em portugues.
          type="text"
          inputMode="decimal"
          placeholder="corpo"
          value={peso}
          onChange={(e) => {
            setPeso(e.target.value);
            const g = lerPeso(e.target.value);
            if (g !== undefined) onMudar({ ...serie, pesoG: g });
          }}
          aria-label={`Carga da série ${n}, em quilos`}
          aria-invalid={pesoInvalido}
        />
      </label>

      <label className="serie-campo-rotulo">
        <span className="sr-only">Repetições da série {n}</span>
        <input
          ref={campoReps}
          className={CLASSE_CAMPO}
          type="number"
          inputMode="numeric"
          min={1}
          max={200}
          value={serie.reps || ""}
          onChange={(e) => onMudar({ ...serie, reps: Number(e.target.value) })}
          aria-label={`Repetições da série ${n}`}
        />
      </label>

      {comCheck && (
        <button
          type="button"
          className="serie-check"
          aria-pressed={serie.feita}
          disabled={!serie.reps}
          onClick={onMarcar}
          aria-label={`Série ${n} feita`}
        >
          <Check size={18} />
        </button>
      )}

      <button
        type="button"
        className="icon-btn serie-remover"
        onClick={onRemover}
        aria-label={`Remover série ${n}`}
      >
        <X size={15} />
      </button>
    </li>
  );
}

export function EditorDeExercicio({
  nome,
  series,
  ultimaVez,
  salvando,
  comCheck = false,
  onSalvar,
  onGuardar,
  onCancelar,
}: {
  nome: string;
  series: Serie[];
  ultimaVez: { dia: string | null; series: Serie[] } | null;
  salvando: boolean;
  /** Treino aberto: cada serie tem check. Depois do check-out, toda serie e feita. */
  comCheck?: boolean;
  /** Salvar e fechar. */
  onSalvar: (series: Serie[]) => void;
  /** Salvar sem fechar: o que o check faz a cada toque. */
  onGuardar?: (series: Serie[]) => void;
  onCancelar: () => void;
}) {
  const nova = (base?: Serie): Serie => ({
    reps: base?.reps ?? 10,
    pesoG: base?.pesoG ?? null,
    tipo: "NORMAL",
    // Com o treino aberto a serie nasce por fazer; depois do check-out o
    // servidor grava tudo como feito, e a tela diz o mesmo.
    feita: !comCheck,
  });

  const [lista, setLista] = useState<SerieLocal[]>(() =>
    series.length > 0 ? comId(series, true) : comId([nova()], false),
  );
  const [focarUltima, setFocarUltima] = useState(false);

  // No check-out o editor continua aberto e so o check some. As series que o
  // servidor conhecia sem check acabaram de ser descartadas (a pessoa confirmou
  // no aviso), entao saem da tela tambem: senao o editor mostraria uma serie que
  // o treino ja nao tem. Ajustado no render, e nao num efeito, como o React
  // recomenda para estado que depende de uma prop que mudou. O foco da ultima
  // linha desliga junto: tirada a ultima, a de cima viraria a ultima e puxaria
  // o foco, rolando a tela (e abrindo o teclado) sem a pessoa ter tocado nela.
  const [comCheckAntes, setComCheckAntes] = useState(comCheck);
  if (comCheckAntes !== comCheck) {
    setComCheckAntes(comCheck);
    if (!comCheck) {
      setLista(semAsDescartadas(lista));
      setFocarUltima(false);
    }
  }

  // Serie nova herda a anterior: 4x10 com 40kg vira digitar uma vez e tocar +.
  function acrescentar() {
    setLista([...lista, { ...nova(lista[lista.length - 1]), _id: novoId(), _enviada: false }]);
    setFocarUltima(true);
  }

  /**
   * Troca a lista e, quando pedido, salva na hora sem fechar o editor. O check
   * salva sempre; mexer numa serie ja marcada (corrigir a carga, trocar o tipo,
   * remove-la) tambem, senao a correcao feita depois do check se perderia ao
   * finalizar sem tocar em Salvar. Serie sem check so vai no proximo salvar: ela
   * nao conta ate ser marcada.
   */
  function aplicar(atualizada: SerieLocal[], salvarJa: boolean) {
    // Com alguma serie sem repeticao o servidor recusaria a lista inteira; a
    // mudanca fica na tela e vai junto no proximo salvar.
    const enviar = comCheck && salvarJa && todasValidas(atualizada) && onGuardar !== undefined;
    if (!enviar) {
      setLista(atualizada);
      return;
    }
    onGuardar(semId(atualizada, comCheck));
    // A lista vai inteira: dali em diante o servidor conhece todas as series.
    setLista(atualizada.map((s) => ({ ...s, _enviada: true })));
  }

  function marcar(i: number) {
    aplicar(
      lista.map((v, j) => (j === i ? { ...v, feita: !v.feita } : v)),
      true,
    );
  }

  function copiarAnterior(i: number) {
    const anterior = ultimaVez?.series[i];
    if (!anterior) return;
    // Id novo de proposito: remonta a linha, e o campo de carga (que guarda o
    // proprio texto) nasce com o valor copiado.
    aplicar(
      lista.map((v, j) =>
        j === i ? { ...v, reps: anterior.reps, pesoG: anterior.pesoG, _id: novoId() } : v,
      ),
      lista[i].feita,
    );
  }

  const temAnterior = (ultimaVez?.series.length ?? 0) > 0;
  const semAnterior = !temAnterior;
  // Repetir troca a lista inteira por series sem check: com alguma ja marcada,
  // ele apagaria o que a pessoa acabou de fazer.
  const podeRepetir = temAnterior && !(comCheck && lista.some((s) => s.feita));

  return (
    <div className="exercicio-editor">
      <div className="exercicio-editor-topo">
        <strong className="exercicio-editor-nome">{nome}</strong>
        <button
          type="button"
          className="icon-btn"
          onClick={onCancelar}
          aria-label="Fechar"
        >
          <X size={16} />
        </button>
      </div>

      {podeRepetir && (
        <button
          type="button"
          className="btn-fantasma exercicio-repetir"
          onClick={() =>
            setLista(comId(ultimaVez!.series.map((s) => ({ ...s, feita: !comCheck })), false))
          }
        >
          <Copy size={14} />
          Repetir {resumoDasSeries(ultimaVez!.series)}
        </button>
      )}

      <div className={`serie-grade ${comCheck ? "" : "serie-grade--sem-check"}`}>
        <div className="serie-cabecalho" aria-hidden="true">
          <span>Série</span>
          <span>Anterior</span>
          <span>kg</span>
          <span>Reps</span>
          {comCheck && <Check size={14} />}
          <span />
        </div>

        <ul className="serie-lista">
          {lista.map((s, i) => (
            <LinhaDaSerie
              key={s._id}
              indice={i}
              selo={seloDaSerie(lista, i)}
              serie={s}
              anterior={semAnterior ? undefined : ultimaVez!.series[i]}
              comCheck={comCheck}
              autoFoco={focarUltima && i === lista.length - 1}
              onMudar={(mudada) =>
                aplicar(
                  lista.map((v, j) =>
                    j === i ? { ...mudada, _id: v._id, _enviada: v._enviada } : v,
                  ),
                  s.feita,
                )
              }
              onCopiarAnterior={() => copiarAnterior(i)}
              onMarcar={() => marcar(i)}
              onRemover={() => aplicar(lista.filter((_, j) => j !== i), s.feita)}
            />
          ))}
        </ul>
      </div>

      <button type="button" className="btn-fantasma serie-add" onClick={acrescentar}>
        <Plus size={15} />
        Série
      </button>

      <p className="exercicio-dica">
        Carga em branco é peso do corpo. Toque no número da série para trocar o
        tipo (aquecimento não conta no volume nem nos recordes).
        {comCheck && " Marque ✓ ao terminar cada série: as sem ✓ são descartadas ao finalizar o treino."}
      </p>

      <button
        type="button"
        className="btn btn--pequeno"
        disabled={salvando || !todasValidas(lista)}
        onClick={() => onSalvar(semId(lista, comCheck))}
      >
        <Check size={16} />
        {salvando ? "Salvando..." : "Salvar"}
      </button>
    </div>
  );
}

export function SeletorDeExercicio({
  catalogo,
  onEscolher,
  onCancelar,
}: {
  catalogo: Exercicio[];
  onEscolher: (nome: string) => void;
  onCancelar: () => void;
}) {
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    campo.current?.focus();
  }, []);

  // Sugestao vem do proprio historico: e o que faz o nome digitado uma vez
  // nunca mais precisar ser digitado inteiro -- e o que mantem o dado
  // consistente, porque escolher da lista nao cria variacao de escrita.
  const sugestoes = useMemo(() => {
    const busca = texto.trim().toLowerCase();
    if (!busca) return catalogo.slice(0, 8);

    return catalogo.filter((e) => e.nome.toLowerCase().includes(busca)).slice(0, 8);
  }, [catalogo, texto]);

  const nomeNovo = texto.trim();
  const jaExiste = catalogo.some((e) => e.nome.toLowerCase() === nomeNovo.toLowerCase());

  return (
    <div className="exercicio-seletor">
      <div className="exercicio-editor-topo">
        <input
          ref={campo}
          className="serie-campo exercicio-busca"
          type="text"
          placeholder="Qual exercício?"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && nomeNovo) onEscolher(nomeNovo);
          }}
          aria-label="Nome do exercício"
        />
        <button type="button" className="icon-btn" onClick={onCancelar} aria-label="Fechar">
          <X size={16} />
        </button>
      </div>

      {sugestoes.length > 0 && (
        <ul className="exercicio-sugestoes">
          {sugestoes.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => onEscolher(e.nome)}>
                {e.nome}
              </button>
            </li>
          ))}
        </ul>
      )}

      {nomeNovo && !jaExiste && (
        <button
          type="button"
          className="btn-fantasma exercicio-criar"
          onClick={() => onEscolher(nomeNovo)}
        >
          <Plus size={14} />
          Usar &ldquo;{nomeNovo}&rdquo;
        </button>
      )}
    </div>
  );
}

export function SeriesDoTreino({
  exercicios,
  catalogo,
  ultimaVezDe,
  salvando,
  comCheck = false,
  onAbrirEditor,
  onSalvar,
  onGuardar,
  onRemover,
  onAbrirProgressao,
}: {
  exercicios: ExercicioDoTreino[];
  catalogo: Exercicio[];
  ultimaVezDe: (nome: string) => { dia: string | null; series: Serie[] } | null;
  salvando: boolean;
  /** Treino aberto: as series tem check (ver `EditorDeExercicio`). */
  comCheck?: boolean;
  /** Avisa que o editor abriu, para o container buscar "a ultima vez". */
  onAbrirEditor: (nome: string) => void;
  onSalvar: (nome: string, series: Serie[]) => void;
  /** Salvar sem fechar o editor (o check). */
  onGuardar?: (nome: string, series: Serie[]) => void;
  onRemover: (exerciseId: string) => void;
  onAbrirProgressao: (exerciseId: string) => void;
}) {
  const [editando, setEditando] = useState<string | null>(null);
  const [escolhendo, setEscolhendo] = useState(false);

  // Buscar "a ultima vez" e efeito colateral: sai daqui, do EVENTO de abrir,
  // e nunca do render do editor -- efeito em render o React nao garante.
  function abrirEditor(nome: string) {
    setEditando(nome);
    onAbrirEditor(nome);
  }

  const emEdicao = editando
    ? exercicios.find((e) => e.nome === editando)
    : undefined;

  return (
    <section className="series-secao" aria-label="Exercícios do treino">
      <h2 className="series-titulo">Exercícios</h2>

      {exercicios.length === 0 && !escolhendo && !editando && (
        <p className="series-vazio">
          Nada registrado ainda. Anotar é opcional — o treino conta do mesmo
          jeito.
        </p>
      )}

      <ul className="exercicio-lista">
        {exercicios.map((e) => (
          <li key={e.id} className="exercicio-item">
            <button
              type="button"
              className="exercicio-abrir"
              onClick={() => abrirEditor(e.nome)}
            >
              <span className="exercicio-nome">{e.nome}</span>
              <span className="exercicio-resumo">{resumoDoExercicio(e.series, comCheck)}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => onAbrirProgressao(e.id)}
              aria-label={`Ver progressão de ${e.nome}`}
            >
              <ChevronRight size={16} />
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={() => onRemover(e.id)}
              aria-label={`Remover ${e.nome} do treino`}
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>

      {editando && (
        <EditorDeExercicio
          nome={editando}
          series={emEdicao?.series ?? []}
          ultimaVez={ultimaVezDe(editando)}
          salvando={salvando}
          comCheck={comCheck}
          onSalvar={(series) => {
            onSalvar(editando, series);
            setEditando(null);
          }}
          onGuardar={onGuardar ? (series) => onGuardar(editando, series) : undefined}
          onCancelar={() => setEditando(null)}
        />
      )}

      {escolhendo && !editando && (
        <SeletorDeExercicio
          catalogo={catalogo}
          onEscolher={(nome) => {
            setEscolhendo(false);
            abrirEditor(nome);
          }}
          onCancelar={() => setEscolhendo(false)}
        />
      )}

      {!escolhendo && !editando && (
        <button
          type="button"
          className="btn-fantasma exercicio-add"
          onClick={() => setEscolhendo(true)}
        >
          <Plus size={15} />
          Exercício
        </button>
      )}
    </section>
  );
}
