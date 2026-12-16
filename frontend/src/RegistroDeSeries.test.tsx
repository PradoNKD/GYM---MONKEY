import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RegistroDeSeries } from "./RegistroDeSeries";
import {
  buscarExercicios,
  buscarExerciciosDoTreino,
  buscarUltimaVez,
  salvarSeries,
} from "./api";
import type { RegistroDeExercicios, Serie } from "./types";

/**
 * O container do registro de series: a fila de gravacao do check, a contagem
 * das series sem check e a releitura quando o treino fecha (Fase 1, PR 1).
 * O editor em si esta em SeriesDoTreino.test.tsx.
 */
vi.mock("./AuthContext", () => ({ useAuth: () => ({ token: "tok" }) }));

vi.mock("./api", () => ({
  buscarExercicios: vi.fn(),
  buscarExerciciosDoTreino: vi.fn(),
  buscarProgressao: vi.fn(),
  buscarUltimaVez: vi.fn(),
  removerExercicioDoTreino: vi.fn(),
  salvarSeries: vi.fn(),
}));

const s = (reps: number, pesoG: number | null, feita: boolean): Serie => ({
  reps,
  pesoG,
  tipo: "NORMAL",
  feita,
});

const treinoCom = (series: Serie[]): RegistroDeExercicios => ({
  exercicios: [{ id: "e1", nome: "Supino", series }],
});

beforeEach(() => {
  vi.mocked(buscarExerciciosDoTreino).mockReset().mockResolvedValue(treinoCom([s(10, 40000, false)]));
  vi.mocked(buscarExercicios)
    .mockReset()
    .mockResolvedValue({ exercicios: [{ id: "e1", nome: "Supino", series: 1 }] });
  vi.mocked(buscarUltimaVez).mockReset().mockResolvedValue({ dia: null, series: [] });
  vi.mocked(salvarSeries).mockReset();
});

async function abrirSupino() {
  await userEvent.click(await screen.findByRole("button", { name: /^Supino/ }));
}

describe("fila de gravacao do check", () => {
  // Tres PUTs em paralelo deixariam a ultima resposta a chegar -- e nao a do
  // ultimo toque -- decidir o que fica salvo.
  it("tres toques rapidos viram uma gravacao por vez, e a ultima lista vale", async () => {
    let liberar!: (r: RegistroDeExercicios) => void;
    vi.mocked(salvarSeries)
      .mockImplementationOnce(() => new Promise((ok) => (liberar = ok)))
      .mockImplementation(async (_t, _s, _n, series) => treinoCom(series));
    render(<RegistroDeSeries sessionId="t1" emAndamento />);
    await abrirSupino();

    const check = screen.getByRole("button", { name: "Série 1 feita" });
    await userEvent.click(check); // marca: sai na hora
    await userEvent.click(check); // desmarca: espera
    await userEvent.click(check); // marca de novo: substitui a de cima

    expect(salvarSeries).toHaveBeenCalledTimes(1);
    expect(salvarSeries).toHaveBeenLastCalledWith("tok", "t1", "Supino", [s(10, 40000, true)]);

    liberar(treinoCom([s(10, 40000, true)]));

    await waitFor(() => expect(salvarSeries).toHaveBeenCalledTimes(2));
    expect(salvarSeries).toHaveBeenLastCalledWith("tok", "t1", "Supino", [s(10, 40000, true)]);
  });

  it("uma gravacao que falha nao trava a fila", async () => {
    vi.mocked(salvarSeries)
      .mockRejectedValueOnce(new Error("rede"))
      .mockImplementation(async (_t, _s, _n, series) => treinoCom(series));
    render(<RegistroDeSeries sessionId="t1" emAndamento />);
    await abrirSupino();

    const check = screen.getByRole("button", { name: "Série 1 feita" });
    await userEvent.click(check);
    expect(await screen.findByText(/Não foi possível salvar/)).toBeInTheDocument();
    await userEvent.click(check);

    await waitFor(() => expect(salvarSeries).toHaveBeenCalledTimes(2));
  });
});

describe("series sem check", () => {
  it("com o treino aberto, conta as sem check para o aviso de finalizar", async () => {
    const onPendentes = vi.fn();
    vi.mocked(buscarExerciciosDoTreino).mockResolvedValue(
      treinoCom([s(10, 40000, true), s(10, 40000, false), s(8, 40000, false)]),
    );

    render(<RegistroDeSeries sessionId="t1" emAndamento onPendentes={onPendentes} />);

    await waitFor(() => expect(onPendentes).toHaveBeenLastCalledWith(2));
  });

  it("com o treino fechado, nao ha pendencia", async () => {
    const onPendentes = vi.fn();
    vi.mocked(buscarExerciciosDoTreino).mockResolvedValue(treinoCom([s(10, 40000, false)]));

    render(<RegistroDeSeries sessionId="t1" emAndamento={false} onPendentes={onPendentes} />);

    await waitFor(() => expect(buscarExerciciosDoTreino).toHaveBeenCalled());
    expect(onPendentes).not.toHaveBeenCalledWith(1);
  });

  // Ao finalizar, o servidor apaga as series sem check: a lista na tela
  // precisa ser relida, senao elas continuariam aparecendo.
  it("rele a lista quando o treino fecha", async () => {
    const { rerender } = render(<RegistroDeSeries sessionId="t1" emAndamento />);
    await waitFor(() => expect(buscarExerciciosDoTreino).toHaveBeenCalledTimes(1));

    vi.mocked(buscarExerciciosDoTreino).mockResolvedValue({ exercicios: [] });
    rerender(<RegistroDeSeries sessionId="t1" emAndamento={false} />);

    await waitFor(() => expect(buscarExerciciosDoTreino).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/Nada registrado ainda/)).toBeInTheDocument();
  });
});
