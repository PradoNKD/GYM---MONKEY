import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EditorDeExercicio, SeriesDoTreino } from "./SeriesDoTreino";
import { resumoDoExercicio, seloDaSerie, textoDaAnterior } from "./series";
import type { Exercicio, ExercicioDoTreino, Serie, TipoDeSerie } from "./types";

const s = (
  reps: number,
  pesoG: number | null,
  tipo: TipoDeSerie = "NORMAL",
  feita = true,
): Serie => ({ reps, pesoG, tipo, feita });

function editor(over: Partial<Parameters<typeof EditorDeExercicio>[0]> = {}) {
  const onSalvar = vi.fn();
  const onGuardar = vi.fn();
  render(
    <EditorDeExercicio
      nome="Supino reto"
      series={[]}
      ultimaVez={null}
      salvando={false}
      onSalvar={onSalvar}
      onGuardar={onGuardar}
      onCancelar={vi.fn()}
      {...over}
    />,
  );
  return { onSalvar, onGuardar };
}

const campoCarga = (n: number) =>
  screen.getByLabelText(`Carga da série ${n}, em quilos`) as HTMLInputElement;
const campoReps = (n: number) =>
  screen.getByLabelText(`Repetições da série ${n}`) as HTMLInputElement;

describe("EditorDeExercicio", () => {
  it("abre com uma serie, para nao comecar vazio", () => {
    editor();

    expect(campoReps(1)).toBeInTheDocument();
  });

  // O que economiza toque na academia: 4x10 com 40kg e digitar uma vez.
  it("serie nova nasce com os valores da anterior", async () => {
    editor({ series: [s(10, 40000)] });

    await userEvent.click(screen.getByRole("button", { name: "Série" }));

    expect(campoReps(2).value).toBe("10");
    expect(campoCarga(2).value).toBe("40");
  });

  it("salva o que foi digitado, sem a identidade interna", async () => {
    const { onSalvar } = editor({ series: [s(10, 40000)] });

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([s(10, 40000)]);
  });

  // parseFloat("42,5") devolveria 42 e a fracao sumiria em silencio.
  it("aceita virgula como separador decimal", async () => {
    const { onSalvar } = editor({ series: [s(10, null)] });

    await userEvent.type(campoCarga(1), "42,5");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([s(10, 42500)]);
  });

  it("campo de carga vazio e peso do corpo, e salva", async () => {
    const { onSalvar } = editor({ series: [s(8, null)] });

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([s(8, null)]);
  });

  /**
   * Regressao de um bug real: com `key={indice}` o React reaproveitava as
   * linhas ao remover uma serie, e o campo de carga passava a mostrar o texto
   * do vizinho -- o valor certo estava no estado, e a tela mentia.
   */
  it("remover a serie do meio nao embaralha o que os campos mostram", async () => {
    const { onSalvar } = editor({
      series: [s(12, 40000), s(10, 45000), s(8, 50000)],
    });

    await userEvent.click(screen.getByRole("button", { name: "Remover série 2" }));

    expect(campoCarga(1).value).toBe("40");
    expect(campoCarga(2).value).toBe("50");
    expect(campoReps(2).value).toBe("8");

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onSalvar).toHaveBeenCalledWith([s(12, 40000), s(8, 50000)]);
  });

  describe("repetir a ultima vez", () => {
    it("nao aparece para exercicio estreando", () => {
      editor({ ultimaVez: { dia: null, series: [] } });

      expect(screen.queryByText(/Repetir/)).not.toBeInTheDocument();
    });

    it("traz as series do treino anterior de uma vez", async () => {
      const { onSalvar } = editor({
        ultimaVez: { dia: "2026-09-10", series: [s(10, 40000), s(8, 42500)] },
      });

      await userEvent.click(screen.getByRole("button", { name: /Repetir/ }));

      expect(campoCarga(1).value).toBe("40");
      expect(campoCarga(2).value).toBe("42,5");

      await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
      expect(onSalvar).toHaveBeenCalledWith([s(10, 40000), s(8, 42500)]);
    });

    it("mostra o resumo do que vai repetir", () => {
      editor({
        ultimaVez: { dia: "2026-09-10", series: [s(10, 40000), s(10, 40000)] },
      });

      expect(screen.getByRole("button", { name: /2x10 · 40 kg/ })).toBeInTheDocument();
    });
  });
});

describe("SeriesDoTreino", () => {
  const catalogo: Exercicio[] = [
    { id: "e1", nome: "Supino reto", series: 12 },
    { id: "e2", nome: "Remada curvada", series: 4 },
  ];

  function lista(exercicios: ExercicioDoTreino[] = []) {
    const props = {
      onSalvar: vi.fn(),
      onRemover: vi.fn(),
      onAbrirProgressao: vi.fn(),
      onAbrirEditor: vi.fn(),
    };
    render(
      <SeriesDoTreino
        exercicios={exercicios}
        catalogo={catalogo}
        ultimaVezDe={() => null}
        salvando={false}
        {...props}
      />,
    );
    return props;
  }

  // Anotar e opcional: o treino conta do mesmo jeito, e a tela precisa dizer.
  it("o vazio nao cobra", () => {
    lista();

    expect(screen.getByText(/opcional/i)).toBeInTheDocument();
    expect(screen.queryByText(/faltou|voce nao|precisa/i)).not.toBeInTheDocument();
  });

  it("mostra o resumo de cada exercicio", () => {
    lista([{ id: "e1", nome: "Supino reto", series: [s(10, 40000), s(10, 40000)] }]);

    expect(screen.getByText("Supino reto")).toBeInTheDocument();
    expect(screen.getByText("2x10 · 40 kg")).toBeInTheDocument();
  });

  // Buscar "a ultima vez" e efeito: sai do evento, nunca do render.
  it("avisa que o editor abriu, para o container buscar a ultima vez", async () => {
    const { onAbrirEditor } = lista([
      { id: "e1", nome: "Supino reto", series: [s(10, 40000)] },
    ]);

    // `^` porque "Ver progressão de Supino reto" tambem casaria.
    await userEvent.click(screen.getByRole("button", { name: /^Supino reto/ }));

    expect(onAbrirEditor).toHaveBeenCalledWith("Supino reto");
  });

  it("sugere do proprio historico ao escolher exercicio", async () => {
    lista();

    await userEvent.click(screen.getByRole("button", { name: /Exercício/ }));

    expect(screen.getByRole("button", { name: "Supino reto" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remada curvada" })).toBeInTheDocument();
  });

  it("filtra a sugestao conforme se digita", async () => {
    lista();

    await userEvent.click(screen.getByRole("button", { name: /Exercício/ }));
    await userEvent.type(screen.getByLabelText("Nome do exercício"), "rem");

    expect(screen.getByRole("button", { name: "Remada curvada" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Supino reto" })).not.toBeInTheDocument();
  });

  it("deixa criar um nome que ainda nao existe", async () => {
    const { onAbrirEditor } = lista();

    await userEvent.click(screen.getByRole("button", { name: /Exercício/ }));
    await userEvent.type(screen.getByLabelText("Nome do exercício"), "Crucifixo");
    await userEvent.click(screen.getByRole("button", { name: /Usar/ }));

    expect(onAbrirEditor).toHaveBeenCalledWith("Crucifixo");
  });

  it("nao oferece criar o que ja esta no catalogo", async () => {
    lista();

    await userEvent.click(screen.getByRole("button", { name: /Exercício/ }));
    await userEvent.type(screen.getByLabelText("Nome do exercício"), "Supino reto");

    expect(screen.queryByRole("button", { name: /Usar/ })).not.toBeInTheDocument();
  });
});

// Fase 1, PR 1: tipo de serie, check e coluna ANTERIOR.
describe("selo e coluna ANTERIOR", () => {
  it("numera so as series normais e mostra a letra dos outros tipos", () => {
    const lista = [s(12, 20000, "AQUECIMENTO"), s(10, 40000), s(10, 40000), s(8, 30000, "DROP"), s(6, 40000, "FALHA")];

    expect(lista.map((_, i) => seloDaSerie(lista, i))).toEqual(["A", "1", "2", "D", "F"]);
  });

  it("escreve a anterior como carga x reps, e corpo sem carga", () => {
    expect(textoDaAnterior(s(10, 42500))).toBe("42,5 × 10");
    expect(textoDaAnterior(s(12, null))).toBe("corpo × 12");
  });

  it("mostra a mesma linha da ultima vez, e um toque copia os valores", async () => {
    const { onSalvar } = editor({
      series: [s(10, 40000), s(10, 40000)],
      ultimaVez: { dia: "2026-12-09", series: [s(8, 45000)] },
    });

    // A segunda linha nao existia da ultima vez.
    expect(screen.getByRole("button", { name: "Série 2 sem registro anterior" })).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: /Usar a série 1 da última vez: 45 × 8/ }));

    expect(campoCarga(1).value).toBe("45");
    expect(campoReps(1).value).toBe("8");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(onSalvar).toHaveBeenCalledWith([s(8, 45000), s(10, 40000)]);
  });
});

describe("tipo de serie", () => {
  it("o tipo escolhido vai junto ao salvar", async () => {
    const { onSalvar } = editor({ series: [s(12, 20000)] });

    await userEvent.selectOptions(screen.getByLabelText("Tipo da série 1"), "AQUECIMENTO");
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([s(12, 20000, "AQUECIMENTO")]);
  });

  it("serie nova e normal, mesmo depois de um aquecimento", async () => {
    const { onSalvar } = editor({ series: [s(12, 20000, "AQUECIMENTO")] });

    await userEvent.click(screen.getByRole("button", { name: "Série" }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([s(12, 20000, "AQUECIMENTO"), s(12, 20000)]);
  });
});

describe("check da serie (treino aberto)", () => {
  it("sem treino aberto nao ha check: tudo o que se salva conta", () => {
    editor({ series: [s(10, 40000)] });

    expect(screen.queryByRole("button", { name: /feita/ })).not.toBeInTheDocument();
  });

  it("serie nova nasce sem check", async () => {
    const { onSalvar } = editor({ comCheck: true });

    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([s(10, null, "NORMAL", false)]);
  });

  // O check e o gesto de "terminei esta serie": salva na hora, sem fechar.
  it("marcar salva na hora a lista inteira, com a serie feita", async () => {
    const { onGuardar, onSalvar } = editor({
      comCheck: true,
      series: [s(10, 40000, "NORMAL", false), s(10, 40000, "NORMAL", false)],
    });

    await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));

    expect(screen.getByRole("button", { name: "Série 1 feita" })).toHaveAttribute("aria-pressed", "true");
    expect(onGuardar).toHaveBeenCalledWith([s(10, 40000, "NORMAL", true), s(10, 40000, "NORMAL", false)]);
    expect(onSalvar).not.toHaveBeenCalled();
  });

  it("tocar de novo desmarca", async () => {
    const { onGuardar } = editor({ comCheck: true, series: [s(10, 40000)] });

    await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));

    expect(onGuardar).toHaveBeenLastCalledWith([s(10, 40000, "NORMAL", false)]);
  });

  it("serie sem repeticao nao pode ser marcada", async () => {
    editor({ comCheck: true, series: [s(10, 40000, "NORMAL", false)] });

    await userEvent.clear(campoReps(1));

    expect(screen.getByRole("button", { name: "Série 1 feita" })).toBeDisabled();
  });

  // Com uma serie sem repeticao o servidor recusaria a lista inteira.
  it("nao salva na hora se outra serie esta sem repeticao", async () => {
    const { onGuardar } = editor({
      comCheck: true,
      series: [s(10, 40000, "NORMAL", false), s(10, 40000, "NORMAL", false)],
    });

    await userEvent.clear(campoReps(2));
    await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));

    expect(onGuardar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Série 1 feita" })).toHaveAttribute("aria-pressed", "true");
  });

  // Senao a correcao feita depois do check se perderia ao finalizar sem tocar
  // em Salvar.
  it("corrigir a carga de uma serie ja marcada salva na hora", async () => {
    const { onGuardar } = editor({ comCheck: true, series: [s(10, 40000)] });

    await userEvent.clear(campoCarga(1));
    await userEvent.type(campoCarga(1), "42,5");

    expect(onGuardar).toHaveBeenLastCalledWith([s(10, 42500)]);
  });

  it("trocar o tipo de uma serie ja marcada salva na hora", async () => {
    const { onGuardar } = editor({ comCheck: true, series: [s(12, 20000)] });

    await userEvent.selectOptions(screen.getByLabelText("Tipo da série 1"), "AQUECIMENTO");

    expect(onGuardar).toHaveBeenLastCalledWith([s(12, 20000, "AQUECIMENTO")]);
  });

  it("remover uma serie ja marcada salva na hora", async () => {
    const { onGuardar } = editor({
      comCheck: true,
      series: [s(10, 40000), s(8, 40000, "NORMAL", false)],
    });

    await userEvent.click(screen.getByRole("button", { name: "Remover série 1" }));

    expect(onGuardar).toHaveBeenLastCalledWith([s(8, 40000, "NORMAL", false)]);
  });

  it("mexer numa serie sem check nao salva sozinho", async () => {
    const { onGuardar } = editor({ comCheck: true, series: [s(10, 40000, "NORMAL", false)] });

    await userEvent.clear(campoReps(1));
    await userEvent.type(campoReps(1), "8");
    await userEvent.click(screen.getByRole("button", { name: "Remover série 1" }));

    expect(onGuardar).not.toHaveBeenCalled();
  });

  // O editor continua aberto quando o treino fecha: so o check some. A serie
  // que nasceu sem check tem de ir como feita, que e o que a tela mostra.
  it("editor aberto no check-out salva tudo como feito", async () => {
    const props = {
      nome: "Rosca",
      series: [] as Serie[],
      ultimaVez: null,
      salvando: false,
      onSalvar: vi.fn(),
      onGuardar: vi.fn(),
      onCancelar: vi.fn(),
    };
    const { rerender } = render(<EditorDeExercicio {...props} comCheck />);
    await userEvent.click(screen.getByRole("button", { name: "Série" }));

    rerender(<EditorDeExercicio {...props} comCheck={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(props.onSalvar).toHaveBeenCalledWith([s(10, null), s(10, null)]);
  });

  // A serie que o servidor conhecia sem check entrou no aviso e foi descartada
  // ao finalizar. Se voltasse no Salvar, entraria como feita na progressao e
  // no recorde, desfazendo o que a pessoa acabou de confirmar.
  describe("serie descartada no check-out nao volta", () => {
    const props = {
      nome: "Supino reto",
      ultimaVez: null,
      salvando: false,
      onCancelar: vi.fn(),
    };

    it("a que veio do servidor sem check sai do editor", async () => {
      const onSalvar = vi.fn();
      const series = [s(10, 40000), s(10, 40000, "NORMAL", false)];
      const { rerender } = render(
        <EditorDeExercicio {...props} series={series} onSalvar={onSalvar} comCheck />,
      );

      rerender(<EditorDeExercicio {...props} series={series} onSalvar={onSalvar} comCheck={false} />);

      expect(screen.queryByLabelText("Repetições da série 2")).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Salvar" }));
      expect(onSalvar).toHaveBeenCalledWith([s(10, 40000)]);
    });

    it("a que foi junto na gravacao de um check tambem", async () => {
      const onSalvar = vi.fn();
      const onGuardar = vi.fn();
      const { rerender } = render(
        <EditorDeExercicio {...props} series={[]} onSalvar={onSalvar} onGuardar={onGuardar} comCheck />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Série" }));
      await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));
      expect(onGuardar).toHaveBeenLastCalledWith([s(10, null), s(10, null, "NORMAL", false)]);

      rerender(
        <EditorDeExercicio {...props} series={[]} onSalvar={onSalvar} onGuardar={onGuardar} comCheck={false} />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

      expect(onSalvar).toHaveBeenCalledWith([s(10, null)]);
    });

    // Serie que nunca saiu da tela nao estava no aviso: segue a regra de quem
    // anota tudo e so salva no fim.
    it("a acrescentada depois do ultimo check fica, e vai como feita", async () => {
      const onSalvar = vi.fn();
      const onGuardar = vi.fn();
      const { rerender } = render(
        <EditorDeExercicio {...props} series={[]} onSalvar={onSalvar} onGuardar={onGuardar} comCheck />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));
      await userEvent.click(screen.getByRole("button", { name: "Série" }));

      rerender(
        <EditorDeExercicio {...props} series={[]} onSalvar={onSalvar} onGuardar={onGuardar} comCheck={false} />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

      expect(onSalvar).toHaveBeenCalledWith([s(10, null), s(10, null)]);
    });

    it("tirar a ultima linha no check-out nao puxa o foco para a de cima", async () => {
      const onGuardar = vi.fn();
      const { rerender } = render(
        <EditorDeExercicio {...props} series={[]} onSalvar={vi.fn()} onGuardar={onGuardar} comCheck />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Série" }));
      await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));

      rerender(
        <EditorDeExercicio {...props} series={[]} onSalvar={vi.fn()} onGuardar={onGuardar} comCheck={false} />,
      );

      expect(screen.queryByLabelText("Repetições da série 2")).not.toBeInTheDocument();
      expect(campoReps(1)).not.toHaveFocus();
    });

    it("o repetir traz series que o servidor ainda nao conhece", async () => {
      const onSalvar = vi.fn();
      const ultimaVez = { dia: "2026-12-09", series: [s(10, 40000), s(8, 40000)] };
      const series = [s(10, 40000, "NORMAL", false)];
      const { rerender } = render(
        <EditorDeExercicio {...props} series={series} ultimaVez={ultimaVez} onSalvar={onSalvar} comCheck />,
      );
      await userEvent.click(screen.getByRole("button", { name: /Repetir/ }));

      rerender(
        <EditorDeExercicio {...props} series={series} ultimaVez={ultimaVez} onSalvar={onSalvar} comCheck={false} />,
      );
      await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

      expect(onSalvar).toHaveBeenCalledWith([s(10, 40000), s(8, 40000)]);
    });
  });

  it("com alguma serie marcada, o repetir some", async () => {
    editor({
      comCheck: true,
      series: [s(10, 40000, "NORMAL", false)],
      ultimaVez: { dia: "2026-12-09", series: [s(10, 40000)] },
    });
    expect(screen.getByRole("button", { name: /Repetir/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Série 1 feita" }));

    expect(screen.queryByRole("button", { name: /Repetir/ })).not.toBeInTheDocument();
  });

  it("repetir a ultima vez traz as series por fazer", async () => {
    const { onSalvar } = editor({
      comCheck: true,
      ultimaVez: { dia: "2026-12-09", series: [s(12, 20000, "AQUECIMENTO"), s(10, 40000)] },
    });

    await userEvent.click(screen.getByRole("button", { name: /Repetir/ }));
    await userEvent.click(screen.getByRole("button", { name: "Salvar" }));

    expect(onSalvar).toHaveBeenCalledWith([
      s(12, 20000, "AQUECIMENTO", false),
      s(10, 40000, "NORMAL", false),
    ]);
  });
});

describe("resumoDoExercicio", () => {
  it("resume as series de trabalho, sem o aquecimento", () => {
    expect(resumoDoExercicio([s(12, 20000, "AQUECIMENTO"), s(10, 40000), s(10, 40000)], false)).toBe(
      "2x10 · 40 kg",
    );
  });

  it("com o treino aberto, conta as series sem check", () => {
    expect(resumoDoExercicio([s(10, 40000), s(10, 40000, "NORMAL", false)], true)).toBe(
      "2x10 · 40 kg · 1 sem ✓",
    );
  });

  it("so com aquecimento, resume o aquecimento", () => {
    expect(resumoDoExercicio([s(12, 20000, "AQUECIMENTO")], false)).toBe("1x12 · 20 kg");
  });
});
