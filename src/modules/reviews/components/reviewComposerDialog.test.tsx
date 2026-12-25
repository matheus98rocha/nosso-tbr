import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUserStore } from "@/stores/userStore";
import type { User } from "@/types/user.types";

import { resetReviewComposerStore, useReviewComposerStore } from "../stores";
import ReviewComposerDialog from "./reviewComposerDialog";

const { getMineByBookId } = vi.hoisted(() => ({
  getMineByBookId: vi.fn(),
}));

vi.mock("../services", () => ({
  ReviewsService: class {
    getMineByBookId = getMineByBookId;
    upsert = vi.fn();
    deleteReview = vi.fn();
  },
}));

function renderDialog() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ReviewComposerDialog />
    </QueryClientProvider>,
  );
}

describe("ReviewComposerDialog", () => {
  beforeEach(() => {
    resetReviewComposerStore();
    getMineByBookId.mockReset();
    getMineByBookId.mockImplementation(async () => ({
      review: null,
      ratingStars: null,
      bookStatus: useReviewComposerStore.getState().book?.status ?? null,
    }));
    useUserStore.setState({ user: { id: "alice" } as User });
  });

  it("mostra o contador e publica quando há texto, mesmo sem estrelas", async () => {
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: "Tolkien",
        imageUrl: null,
        status: "finished",
        isSolo: false,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByText("Leitura finalizada")).toBeInTheDocument();
    expect(screen.getByText("0/500")).toBeInTheDocument();
    const field = screen.getByLabelText("O que você achou");
    await waitFor(() => expect(field).toBeEnabled());
    await user.type(field, "Oi");
    expect(field).toHaveValue("Oi");
    expect(document.getElementById("review-content-count")).toHaveTextContent("2/500");
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeEnabled();
  });

  it("na finalização, sem texto, salva só a avaliação", async () => {
    useReviewComposerStore.setState({
      open: true,
      mode: "finish",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: null,
        imageUrl: null,
        status: "finished",
        isSolo: true,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByText(/Livro privado/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "4 estrelas" })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "4 estrelas" }));
    expect(screen.getByRole("button", { name: "Salvar avaliação" })).toBeEnabled();
    await user.click(screen.getByRole("button", { name: "4 estrelas" }));
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeDisabled();
  });

  it("publica a resenha depois de tirar as estrelas", async () => {
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: "Tolkien",
        imageUrl: null,
        status: "finished",
        isSolo: false,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "5 estrelas (ótima)" }),
      ).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: "5 estrelas (ótima)" }));
    await user.click(screen.getByRole("button", { name: "5 estrelas (ótima)" }));
    await user.type(screen.getByLabelText("O que você achou"), "Sem nota");
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeEnabled();
  });

  it("libera publicação sem estrelas quando o livro foi abandonado", async () => {
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-2",
        title: "1984",
        author: "George Orwell",
        imageUrl: null,
        status: "abandoned",
        isSolo: false,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByText("Livro abandonado")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "5 estrelas (ótima)" }),
      ).toBeEnabled(),
    );
    await user.type(screen.getByLabelText("O que você achou"), "Parei no meio");
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeEnabled();
  });

  it("não mostra estrelas nem libera publicação quando a leitura ainda está em andamento", async () => {
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-3",
        title: "1984",
        author: "George Orwell",
        imageUrl: null,
        status: "reading",
        isSolo: false,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByText("Lendo agora")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "5 estrelas (ótima)" })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText("O que você achou")).toBeEnabled(),
    );
    await user.type(screen.getByLabelText("O que você achou"), "Ainda lendo");
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeDisabled();
  });

  it("na finalização de livro pausado, estrelas sozinhas não salvam só a avaliação", async () => {
    useReviewComposerStore.setState({
      open: true,
      mode: "finish",
      book: {
        id: "book-3",
        title: "Duna",
        author: "Frank Herbert",
        imageUrl: null,
        status: "paused",
        isSolo: true,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByText("Leitura pausada")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "4 estrelas" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvar avaliação" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeDisabled();
    await waitFor(() =>
      expect(screen.getByLabelText("O que você achou")).toBeEnabled(),
    );
    await user.type(screen.getByLabelText("O que você achou"), "Parei no meio");
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeDisabled();
  });

  it("não libera a publicação quando a resenha salva não carrega", async () => {
    getMineByBookId.mockRejectedValue(new Error("falha ao carregar"));
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: "Tolkien",
        imageUrl: null,
        status: "finished",
        isSolo: false,
      },
    });
    renderDialog();

    expect(
      await screen.findByText("Não foi possível carregar a sua resenha."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("O que você achou")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Publicar resenha" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeEnabled();
  });

  it("libera o compositor depois de recarregar a resenha salva", async () => {
    getMineByBookId
      .mockRejectedValueOnce(new Error("falha ao carregar"))
      .mockResolvedValueOnce({
        review: {
          id: "review-1",
          stars: 4,
          content: "Texto salvo",
          readingStatus: "finished",
        },
        ratingStars: 4,
        bookStatus: "finished",
      });
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: "Tolkien",
        imageUrl: null,
        status: "finished",
        isSolo: false,
      },
    });
    const user = userEvent.setup();
    renderDialog();

    expect(
      await screen.findByText("Não foi possível carregar a sua resenha."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    await waitFor(() =>
      expect(screen.getByLabelText("O que você achou")).toBeEnabled(),
    );
    expect(screen.getByLabelText("O que você achou")).toHaveValue("Texto salvo");
    expect(
      screen.queryByText("Não foi possível carregar a sua resenha."),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar resenha" })).toBeEnabled();
  });
});
