import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/clientJsonFetch";
import { useUserStore } from "@/stores/userStore";
import type { User } from "@/types/user.types";

import { resetReviewComposerStore, useReviewComposerStore } from "../stores";
import type { ReviewComposerBook, ReviewMine } from "../types";
import { reviewQueryKeys } from "../utils";
import { useReviewComposerForm } from "./useReviewComposerForm";

const { getMineByBookId, upsert, deleteReview } = vi.hoisted(() => ({
  getMineByBookId: vi.fn(),
  upsert: vi.fn(),
  deleteReview: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn() }),
}));

vi.mock("../services", () => ({
  ReviewsService: class {
    getMineByBookId = getMineByBookId;
    upsert = upsert;
    deleteReview = deleteReview;
  },
}));

const alice = { id: "alice" } as User;
const bob = { id: "bob" } as User;

const aliceReview: ReviewMine = {
  id: "review-alice",
  stars: 5,
  content: "Texto privado da Alice",
  readingStatus: "finished",
};

function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 120_000, refetchOnMount: false },
      mutations: { retry: false },
    },
  });
  queryClient.setQueryData(reviewQueryKeys.mineByBook(alice.id, "book-1"), {
    review: aliceReview,
    ratingStars: 5,
  });

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  return renderHook(() => useReviewComposerForm(), { wrapper });
}

describe("useReviewComposerForm", () => {
  beforeEach(() => {
    resetReviewComposerStore();
    getMineByBookId.mockReset();
    upsert.mockReset();
    deleteReview.mockReset();
    upsert.mockResolvedValue({ published: false, reviewId: null, stars: 4 });
    deleteReview.mockResolvedValue({ ok: true });
    getMineByBookId.mockResolvedValue({
      review: aliceReview,
      ratingStars: 5,
    });
    useUserStore.setState({ user: alice });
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
  });

  it("preenche a resenha salva do leitor atual", async () => {
    getMineByBookId.mockResolvedValue({
      review: aliceReview,
      ratingStars: 5,
      bookStatus: "finished",
    });
    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });
    expect(result.current.stars).toBe(5);
  });

  it("não publica o texto do leitor anterior quando a conta muda", async () => {
    let resolveBob: (value: {
      review: null;
      ratingStars: null;
      bookStatus: "finished";
    }) => void = () => {};
    getMineByBookId.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBob = resolve;
        }),
    );

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      useUserStore.setState({ user: bob });
    });

    await waitFor(() => {
      expect(result.current.content).toBe("");
    });
    expect(result.current.stars).toBeNull();

    act(() => {
      result.current.setStars(4);
    });
    act(() => {
      result.current.submit();
    });
    expect(upsert).not.toHaveBeenCalled();

    resolveBob({ review: null, ratingStars: null, bookStatus: "finished" });

    await waitFor(() => {
      expect(result.current.isLoadingExisting).toBe(false);
    });
    act(() => {
      result.current.setStars(4);
    });
    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-1",
        stars: 4,
        content: "",
      });
    });
    expect(deleteReview).not.toHaveBeenCalled();
  });

  it("não sobrescreve a resenha quando a busca da resenha salva falha", async () => {
    getMineByBookId.mockRejectedValue(new Error("falha ao carregar"));
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 0, refetchOnMount: "always" },
        mutations: { retry: false },
      },
    });
    const { result } = renderHook(() => useReviewComposerForm(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.isExistingError).toBe(true);
    });
    expect(result.current.content).toBe("");
    expect(result.current.hasExistingReview).toBe(false);

    act(() => {
      result.current.setContent("Texto novo que apagaria a resenha");
      result.current.setStars(3);
    });
    act(() => {
      result.current.submit();
    });

    expect(upsert).not.toHaveBeenCalled();
    expect(deleteReview).not.toHaveBeenCalled();
  });

  it("só publica depois que a nova tentativa carrega a resenha salva", async () => {
    getMineByBookId
      .mockRejectedValueOnce(new Error("falha ao carregar"))
      .mockResolvedValueOnce({
        review: aliceReview,
        ratingStars: 5,
        bookStatus: "finished",
      });
    upsert.mockResolvedValue({
      published: true,
      reviewId: "review-alice",
      stars: 5,
    });
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 0, refetchOnMount: "always" },
        mutations: { retry: false },
      },
    });
    const { result } = renderHook(() => useReviewComposerForm(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.isExistingError).toBe(true);
    });
    act(() => {
      result.current.submit();
    });
    expect(upsert).not.toHaveBeenCalled();

    act(() => {
      result.current.retryLoadExisting();
    });

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });
    expect(result.current.isExistingError).toBe(false);
    expect(result.current.hasExistingReview).toBe(true);

    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-1",
        stars: 5,
        content: "Texto privado da Alice",
      });
    });
    expect(deleteReview).not.toHaveBeenCalled();
  });

  it("não deixa o cache anterior travar as estrelas de quem acabou de finalizar", async () => {
    getMineByBookId.mockReturnValue(new Promise(() => {}));
    useReviewComposerStore.setState({
      open: true,
      mode: "finish",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: null,
        imageUrl: null,
        status: "finished",
        isSolo: false,
      },
    });

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 120_000, refetchOnMount: false },
      },
    });
    queryClient.setQueryData(reviewQueryKeys.mineByBook(alice.id, "book-1"), {
      review: { ...aliceReview, readingStatus: "reading" },
      ratingStars: null,
      bookStatus: "reading",
    });

    const { result } = renderHook(() => useReviewComposerForm(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    expect(result.current.book?.status).toBe("finished");
    expect(result.current.starsAvailable).toBe(true);
    act(() => {
      result.current.setStars(4);
    });
    expect(result.current.stars).toBe(4);
  });

  it("passa a usar o status do livro quando a busca desta abertura responde", async () => {
    getMineByBookId.mockResolvedValue({
      review: { ...aliceReview, readingStatus: "reading" },
      ratingStars: null,
      bookStatus: "finished",
    });
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: null,
        imageUrl: null,
        status: "reading",
        isSolo: false,
      },
    });

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 120_000, refetchOnMount: false },
      },
    });
    queryClient.setQueryData(reviewQueryKeys.mineByBook(alice.id, "book-1"), {
      review: null,
      ratingStars: null,
      bookStatus: "reading",
    });

    const { result } = renderHook(() => useReviewComposerForm(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    await waitFor(() => {
      expect(result.current.book?.status).toBe("finished");
    });
    expect(result.current.starsAvailable).toBe(true);
  });

  it("retira a resenha publicada quando a finalização fica só com a avaliação", async () => {
    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setStars(4);
      result.current.setContent("   ");
    });
    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-1",
        stars: 4,
        content: "",
      });
    });
    expect(deleteReview).toHaveBeenCalledWith("review-alice");
    expect(deleteReview.mock.invocationCallOrder[0]).toBeLessThan(
      upsert.mock.invocationCallOrder[0],
    );
  });

  it("mantém a resenha quando o texto continua na finalização", async () => {
    upsert.mockResolvedValue({ published: true, reviewId: "review-alice", stars: 4 });
    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setStars(4);
    });
    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-1",
        stars: 4,
        content: "Texto privado da Alice",
      });
    });
    expect(deleteReview).not.toHaveBeenCalled();
  });

  it("salva a avaliação quando a resenha já não existe", async () => {
    deleteReview.mockRejectedValue(new ApiError("Resenha não encontrada", 404));
    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setStars(3);
      result.current.setContent("");
    });
    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-1",
        stars: 3,
        content: "",
      });
    });
    expect(deleteReview).toHaveBeenCalledWith("review-alice");
  });

  it("não exclui de novo se a avaliação falha depois da retirada", async () => {
    upsert.mockRejectedValueOnce(new Error("falhou"));
    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setStars(3);
      result.current.setContent("");
    });
    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledTimes(1);
    });

    upsert.mockResolvedValue({ published: false, reviewId: null, stars: 3 });
    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledTimes(2);
    });
    expect(deleteReview).toHaveBeenCalledTimes(1);
  });

  it("descarta o rascunho quando a finalização troca o livro do compositor", async () => {
    const otherReview: ReviewMine = {
      id: "review-2",
      stars: 2,
      content: "Do outro",
      readingStatus: "finished",
    };
    const otherBook: ReviewComposerBook = {
      id: "book-2",
      title: "Outro",
      author: null,
      imageUrl: null,
      status: "finished",
      isSolo: false,
    };
    getMineByBookId.mockImplementation(async (id: string) => {
      if (id === otherBook.id) {
        return { review: otherReview, ratingStars: 2, bookStatus: "finished" };
      }
      return { review: aliceReview, ratingStars: 5, bookStatus: "finished" };
    });

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setStars(4);
      result.current.setContent("Sobre o Hobbit");
    });

    act(() => {
      useReviewComposerStore.getState().openAfterFinish(otherBook, null);
    });

    expect(result.current.book?.id).toBe(otherBook.id);
    expect(result.current.content).toBe("");
    expect(result.current.stars).toBeNull();

    act(() => {
      result.current.submit();
    });
    expect(upsert).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(result.current.content).toBe("Do outro");
    });
    expect(result.current.stars).toBe(2);

    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-2",
        stars: 2,
        content: "Do outro",
      });
    });
  });

  it("publica a resenha salva quando o livro foi abandonado", async () => {
    getMineByBookId.mockResolvedValue({
      review: aliceReview,
      ratingStars: 5,
      bookStatus: "abandoned",
    });
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: null,
        imageUrl: null,
        status: "abandoned",
        isSolo: true,
      },
    });
    upsert.mockResolvedValue({ published: true, reviewId: "review-alice", stars: 1 });

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });
    expect(result.current.book?.status).toBe("abandoned");
    expect(result.current.stars).toBe(5);
    expect(result.current.starsAvailable).toBe(true);
    expect(result.current.submission.ok).toBe(true);

    act(() => {
      result.current.setStars(1);
    });
    expect(result.current.stars).toBe(1);

    act(() => {
      result.current.submit();
    });
    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-1",
        stars: 1,
        content: "Texto privado da Alice",
      });
    });
  });

  it("usa o status ao vivo e não apaga a resenha se a leitura deixou de estar finalizada", async () => {
    getMineByBookId.mockResolvedValue({
      review: aliceReview,
      ratingStars: 5,
      bookStatus: "reading",
    });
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

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.book?.status).toBe("reading");
    });
    expect(result.current.content).toBe("Texto privado da Alice");

    act(() => {
      result.current.setContent("   ");
    });
    expect(result.current.submission).toMatchObject({
      publishesReview: false,
      savesRatingOnly: false,
      ok: false,
    });

    act(() => {
      result.current.submit();
    });
    expect(deleteReview).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("não apaga a resenha ao limpar o texto se o livro não está finalizado", async () => {
    getMineByBookId.mockResolvedValue({
      review: aliceReview,
      ratingStars: 5,
      bookStatus: "reading",
    });
    useReviewComposerStore.setState({
      open: true,
      mode: "compose",
      book: {
        id: "book-1",
        title: "O Hobbit",
        author: null,
        imageUrl: null,
        status: "reading",
        isSolo: true,
      },
    });

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setContent("   ");
    });
    expect(result.current.submission.ok).toBe(false);

    act(() => {
      result.current.submit();
    });
    expect(deleteReview).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("publica a resenha sem estrelas e não salva só a avaliação se o livro foi abandonado", async () => {
    getMineByBookId.mockResolvedValue({
      review: null,
      ratingStars: null,
      bookStatus: "abandoned",
    });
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
    upsert.mockResolvedValue({ published: true, reviewId: "review-2", stars: null });

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.book?.status).toBe("abandoned");
    });

    expect(result.current.starsAvailable).toBe(true);
    expect(result.current.submission.ok).toBe(false);

    act(() => {
      result.current.setContent("Parei");
    });
    expect(result.current.submission).toMatchObject({
      publishesReview: true,
      savesRatingOnly: false,
      ok: true,
    });

    act(() => {
      result.current.submit();
    });
    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-2",
        stars: null,
        content: "Parei",
      });
    });
  });

  it("não exclui a resenha de outro livro quando a finalização troca o livro após limpar o texto", async () => {
    const otherReview: ReviewMine = {
      id: "review-2",
      stars: 2,
      content: "Do outro",
      readingStatus: "finished",
    };
    const otherBook: ReviewComposerBook = {
      id: "book-2",
      title: "Outro",
      author: null,
      imageUrl: null,
      status: "finished",
      isSolo: false,
    };
    getMineByBookId.mockImplementation(async (id: string) => {
      if (id === otherBook.id) {
        return { review: otherReview, ratingStars: 2, bookStatus: "finished" };
      }
      return { review: aliceReview, ratingStars: 5, bookStatus: "finished" };
    });

    const { result } = renderForm();

    await waitFor(() => {
      expect(result.current.content).toBe("Texto privado da Alice");
    });

    act(() => {
      result.current.setStars(4);
      result.current.setContent("");
    });
    act(() => {
      useReviewComposerStore.getState().openAfterFinish(otherBook, null);
    });

    expect(result.current.book?.id).toBe(otherBook.id);
    expect(result.current.content).toBe("");
    expect(result.current.stars).toBeNull();
    expect(deleteReview).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(result.current.content).toBe("Do outro");
    });
    expect(result.current.stars).toBe(2);

    act(() => {
      result.current.submit();
    });

    await waitFor(() => {
      expect(upsert).toHaveBeenCalledWith({
        bookId: "book-2",
        stars: 2,
        content: "Do outro",
      });
    });
    expect(deleteReview).not.toHaveBeenCalled();
  });
});
