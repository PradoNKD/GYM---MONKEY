import { useEffect } from "react";
import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TreinoScreen } from "./TreinoScreen";
import type { ResumoSessoes, Sessao } from "./types";

/**
 * O aviso antes de finalizar com serie sem check (Fase 1, decisao de
 * 2026-12-16).
 *
 * Arquivo proprio porque troca o `RegistroDeSeries` por um dublê: o de verdade
 * busca a API, e aqui so importa o numero que ele informa. O resto da tela esta
 * em TreinoScreen.test.tsx.
 */
let pendentesDoDuble = 0;
/** Deixa o teste mudar a conta depois de montar, como uma gravacao que volta. */
let informarPendentes: (n: number) => void = () => {};

vi.mock("./RegistroDeSeries", () => ({
  RegistroDeSeries: ({ onPendentes }: { onPendentes?: (n: number) => void }) => {
    useEffect(() => {
      informarPendentes = (n) => onPendentes?.(n);
      onPendentes?.(pendentesDoDuble);
    }, [onPendentes]);
    return null;
  },
}));

const aberta: Sessao = {
  id: "s1",
  startedAt: "2026-12-16T12:00:00.000Z",
  endedAt: null,
  durationMin: null,
  status: "OPEN",
  source: "APP",
  dayKey: "2026-12-16",
  workoutTypes: [],
  effort: null,
  note: null,
  contavel: false,
  corrigivel: false,
} as Sessao;

function resumo(): ResumoSessoes {
  return {
    emAndamento: aberta,
    streak: 0,
    recordeDiario: 0,
    semana: { treinos: 0, minutos: 0 },
    meta: {
      semana: { inicio: "2026-12-14", fim: "2026-12-20" },
      meta: 3,
      treinos: 0,
      faltam: 3,
      cumprida: false,
      streakSemanas: 0,
      metaAgendada: null,
      recomeco: false,
      limites: { metaMin: 3, metaMax: 6 },
    },
    conquistas: { novas: [], total: 0, proximo: null },
    freshStart: null,
    regras: {
      duracaoMinimaMin: 20,
      registro: { tiposMax: 3, esforcoMin: 1, esforcoMax: 5, notaMax: 280 },
    },
  };
}

function montar(pendentes: number) {
  pendentesDoDuble = pendentes;
  const onAlternar = vi.fn();
  render(
    <TreinoScreen
      resumo={resumo()}
      carregando={false}
      enviando={false}
      onAlternar={onAlternar}
      onAlterarMeta={vi.fn()}
      salvandoMeta={false}
      novasConquistas={[]}
      onFecharFesta={vi.fn()}
      erro={null}
      sucesso={null}
      acordando={false}
      podeTentarDeNovo={false}
      podeRecarregar={false}
      onRecarregar={vi.fn()}
      registro={null}
    />,
  );
  return { onAlternar };
}

const finalizar = () => screen.getByRole("button", { name: "Finalizar treino" });

describe("finalizar com serie sem check", () => {
  it("sem pendencia, finaliza direto", async () => {
    const { onAlternar } = montar(0);

    await userEvent.click(finalizar());

    expect(onAlternar).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("com pendencia, avisa quantas serao descartadas antes de finalizar", async () => {
    const { onAlternar } = montar(3);

    await userEvent.click(finalizar());

    expect(onAlternar).not.toHaveBeenCalled();
    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "3 séries estão sem ✓ e serão descartadas ao finalizar.",
    );
  });

  it("voltar fecha o aviso sem finalizar", async () => {
    const { onAlternar } = montar(1);

    await userEvent.click(finalizar());
    expect(screen.getByRole("alertdialog")).toHaveTextContent("1 série está sem ✓");
    await userEvent.click(screen.getByRole("button", { name: "Voltar" }));

    expect(onAlternar).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  // A gravacao de um check em voo volta e zera a conta com o aviso aberto.
  it("o aviso some sozinho se a conta zerar, e finalizar volta a ser direto", async () => {
    const { onAlternar } = montar(1);

    await userEvent.click(finalizar());
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    act(() => informarPendentes(0));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    // A pessoa segue treinando e desmarca uma serie: o aviso nao volta sem
    // um novo toque em Finalizar.
    act(() => informarPendentes(1));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(finalizar()).toBeEnabled();

    act(() => informarPendentes(0));
    await userEvent.click(finalizar());
    expect(onAlternar).toHaveBeenCalledTimes(1);
  });

  it("confirmar finaliza", async () => {
    const { onAlternar } = montar(2);

    await userEvent.click(finalizar());
    await userEvent.click(screen.getByRole("button", { name: "Finalizar e descartar" }));

    expect(onAlternar).toHaveBeenCalledTimes(1);
  });
});
