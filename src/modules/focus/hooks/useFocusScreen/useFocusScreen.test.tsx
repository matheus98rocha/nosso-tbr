import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetAll, mockEdit } = vi.hoisted(() => ({
  mockGetAll: vi.fn(),
  mockEdit: vi.fn(),
}));

vi.mock("@/services/books/books.service", () => ({
  BookService: class {
    getAll = mockGetAll;
  },
}));

vi.mock("@/modules/bookUpsert/services/bookUpsert.service", () => ({
  BookUpsertService: class {
    edit = mockEdit;
  },
}));

vi.mock("@/stores/userStore", () => ({
  useUserStore: (selector: (state: { user: { id: string } | null }) => unknown) =>
    selector({ user: { id: "user-1" } }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { useFocusScreen } from "./useFocusScreen";

const book = {
  id: "book-1",
  title: "O nome do vento",
  author: "Patrick Rothfuss",
  authorIds: ["author-1"],
  image_url: "https://example.com/capa.jpg",
  pages: 200,
  status: "reading",
  readerIds: ["user-1"],
  authorId: "author-1",
  chosen_by: "user-1",
  user_id: "user-1",
  start_date: "2026-01-01",
  planned_start_date: null,
  end_date: null,
  gender: "Fantasia",
  is_reread: false,
  reading_rating_stars: null,
  is_favorite: false,
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useFocusScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockGetAll.mockResolvedValue({ data: [book], total: 1 });
    mockEdit.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("carrega livros em leitura e calcula a velocidade padrão", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    expect(result.current.books[0]).toMatchObject({
      id: "book-1",
      currentPage: 1,
      pages: 200,
    });
    expect(result.current.speed).toBe(1);
  });

  it("hidrata livro, meta e mudo de uma sessão persistida", async () => {
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "paused",
        startedAt: null,
        endsAt: null,
        accumulatedSeconds: 42,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: 10,
        muted: true,
        updatedAt: new Date().toISOString(),
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.book?.id).toBe("book-1"));

    expect(result.current.goalPages).toBe(10);
    expect(result.current.goalInput).toBe("10");
    expect(result.current.muted).toBe(true);
  });

  it("sugere o tempo a partir das páginas informadas e aceita a sugestão", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    act(() => {
      result.current.onGoalInputChange("20");
    });
    act(() => {
      result.current.onGoalSubmit();
    });

    await waitFor(() => expect(result.current.suggestedMinutes).toBe(20));

    act(() => {
      result.current.onAcceptSuggestion();
    });

    expect(result.current.durationMinutes).toBe(20);
  });

  it("deriva a meta e sugere o tempo a partir da página atual e da pretendida", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    act(() => {
      result.current.onBookChange("book-1");
    });
    act(() => {
      result.current.onCurrentPageChange("30");
    });
    act(() => {
      result.current.onTargetPageChange("50");
    });

    await waitFor(() => expect(result.current.goalPages).toBe(20));

    expect(result.current.targetPage).toBe(50);
    expect(result.current.suggestedMinutes).toBe(20);
    expect(window.localStorage.getItem("nosso-tbr:focus:pages:user-1")).toBe(
      JSON.stringify({ "book-1": 30 }),
    );

    act(() => {
      result.current.onTargetPageChange("25");
    });

    expect(result.current.targetPage).toBeNull();
    expect(result.current.pageRangeError).toContain("entre 31 e 200");
  });

  it("hidrata a página pretendida de uma sessão persistida", async () => {
    window.localStorage.setItem("nosso-tbr:focus:pages:user-1", "{\"book-1\":30}");
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "paused",
        startedAt: null,
        endsAt: null,
        accumulatedSeconds: 42,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: 20,
        targetPage: 50,
        muted: false,
        updatedAt: new Date().toISOString(),
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.book?.currentPage).toBe(30));

    expect(result.current.targetPage).toBe(50);
    expect(result.current.targetPageInput).toBe("50");
    expect(result.current.currentPageInput).toBe("30");
  });

  it("alterna o modo de contagem e o mudo", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.booksLoading).toBe(false));

    act(() => {
      result.current.onModeChange("stopwatch");
    });
    act(() => {
      result.current.onToggleMute();
    });

    expect(result.current.mode).toBe("stopwatch");
    expect(result.current.muted).toBe(true);
  });

  it("espera os livros antes de abrir o resumo de um timer vencido", async () => {
    let resolveBooks: (value: { data: typeof book[]; total: number }) => void =
      () => undefined;
    mockGetAll.mockImplementation(
      () =>
        new Promise<{ data: typeof book[]; total: number }>((resolve) => {
          resolveBooks = resolve;
        }),
    );

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("finished"));
    expect(result.current.summary).toBeNull();

    await act(async () => {
      resolveBooks({ data: [book], total: 1 });
    });

    await waitFor(() => expect(result.current.summary?.book?.id).toBe("book-1"));
    expect(result.current.summary?.goalPages).toBe(10);
  });

  it("espera os livros antes de abrir o resumo ao encerrar a sessão", async () => {
    let resolveBooks: (value: { data: typeof book[]; total: number }) => void =
      () => undefined;
    mockGetAll.mockImplementation(
      () =>
        new Promise<{ data: typeof book[]; total: number }>((resolve) => {
          resolveBooks = resolve;
        }),
    );

    const startedAt = new Date(Date.now() - 90_000).toISOString();
    const endsAt = new Date(Date.now() + 1_410_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.canFinish).toBe(true));
    expect(result.current.booksLoading).toBe(true);

    act(() => {
      result.current.onFinishSession();
    });

    expect(result.current.summary).toBeNull();

    await act(async () => {
      resolveBooks({ data: [book], total: 1 });
    });

    await waitFor(() => expect(result.current.summary?.book?.id).toBe("book-1"));
    expect(result.current.summary?.goalPages).toBe(10);
  });

  it("não abre o resumo sem o livro quando a lista de leitura falha", async () => {
    mockGetAll.mockRejectedValue(new Error("books failed"));

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("finished"));
    await waitFor(() => expect(result.current.booksError).toBe(true));

    expect(result.current.summary).toBeNull();
  });

  it("recupera o livro da sessão quando a lista de leitura falha", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string; filters?: { status?: string[] } }) => {
        if (params?.bookId === "book-1") {
          return { data: [book], total: 1 };
        }

        throw new Error("books failed");
      },
    );

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.summary?.book?.id).toBe("book-1"));
    expect(result.current.summary?.goalPages).toBe(10);
  });

  it("não abre o resumo em modo livre quando o livro sai da lista e a busca pelo id falha", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          throw new Error("selected book failed");
        }

        return { data: [], total: 49 };
      },
    );

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("finished"));
    await waitFor(() => expect(result.current.booksError).toBe(true));

    expect(result.current.summary).toBeNull();
    expect(result.current.book).toBeNull();
  });

  it("espera a busca pelo id antes de abrir o resumo quando o livro não vem na lista", async () => {
    let resolveSelected: (value: { data: typeof book[]; total: number }) => void =
      () => undefined;

    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          return new Promise<{ data: typeof book[]; total: number }>((resolve) => {
            resolveSelected = resolve;
          });
        }

        return { data: [], total: 49 };
      },
    );

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.status).toBe("finished"));
    await waitFor(() =>
      expect(mockGetAll).toHaveBeenCalledWith(
        expect.objectContaining({ bookId: "book-1" }),
      ),
    );

    expect(result.current.booksLoading).toBe(true);
    expect(result.current.summary).toBeNull();
    expect(result.current.book).toBeNull();

    await act(async () => {
      resolveSelected({ data: [book], total: 1 });
    });

    await waitFor(() => expect(result.current.summary?.book?.id).toBe("book-1"));
    expect(result.current.summary?.goalPages).toBe(10);
    expect(result.current.booksError).toBe(false);
  });

  it("não abre o resumo em modo livre ao encerrar se a busca pelo id falhar", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          throw new Error("selected book failed");
        }

        return { data: [], total: 49 };
      },
    );

    const startedAt = new Date(Date.now() - 90_000).toISOString();
    const endsAt = new Date(Date.now() + 1_410_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.canFinish).toBe(true));
    await waitFor(() => expect(result.current.booksError).toBe(true));

    act(() => {
      result.current.onFinishSession();
    });

    expect(result.current.summary).toBeNull();
    expect(result.current.status).toBe("finished");
    expect(result.current.book).toBeNull();
  });

  it("abre o resumo em modo livre quando a busca pelo id confirma que o livro não existe", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          return { data: [], total: 0 };
        }

        return { data: [], total: 49 };
      },
    );

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.summary).not.toBeNull());
    expect(result.current.summary?.book).toBeNull();
    expect(result.current.booksError).toBe(false);
    expect(result.current.book).toBeNull();
  });

  it("busca o livro da sessão quando ele não vem na primeira página", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          return { data: [book], total: 1 };
        }

        return { data: [], total: 49 };
      },
    );

    const startedAt = new Date(Date.now() - 120_000).toISOString();
    const endsAt = new Date(Date.now() - 60_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 60,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.summary?.book?.id).toBe("book-1"));
    expect(result.current.book?.id).toBe("book-1");
  });

  it("não registra modo livre ao encerrar se o livro da sessão ainda não resolveu", async () => {
    mockGetAll.mockRejectedValue(new Error("books failed"));

    const startedAt = new Date(Date.now() - 90_000).toISOString();
    const endsAt = new Date(Date.now() + 1_410_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.canFinish).toBe(true));
    await waitFor(() => expect(result.current.booksError).toBe(true));

    act(() => {
      result.current.onFinishSession();
    });

    expect(result.current.summary).toBeNull();
    expect(result.current.status).toBe("finished");
  });

  it("abre o resumo com o livro da sessão ao encerrar depois dos livros carregarem", async () => {
    const startedAt = new Date(Date.now() - 90_000).toISOString();
    const endsAt = new Date(Date.now() + 1_410_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: 10,
        targetPage: 40,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.booksLoading).toBe(false));
    await waitFor(() => expect(result.current.canFinish).toBe(true));
    expect(result.current.book?.id).toBe("book-1");

    act(() => {
      result.current.onFinishSession();
    });

    await waitFor(() => expect(result.current.summary?.book?.id).toBe("book-1"));
    expect(result.current.summary?.goalPages).toBe(10);
  });

  it("abre o resumo em modo livre quando a sessão encerrada não tem livro", async () => {
    const startedAt = new Date(Date.now() - 90_000).toISOString();
    const endsAt = new Date(Date.now() + 1_410_000).toISOString();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "timer",
        status: "running",
        startedAt,
        endsAt,
        accumulatedSeconds: 0,
        durationSeconds: 1500,
        selectedBookId: null,
        goalPages: null,
        targetPage: null,
        muted: true,
        updatedAt: startedAt,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.booksLoading).toBe(false));
    await waitFor(() => expect(result.current.canFinish).toBe(true));

    act(() => {
      result.current.onFinishSession();
    });

    await waitFor(() => expect(result.current.summary).not.toBeNull());
    expect(result.current.summary?.book).toBeNull();
  });

  it("aceita preenchimento rápido de páginas dentro do limite do livro", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    act(() => {
      result.current.onBookChange("book-1");
    });
    act(() => {
      result.current.onGoalPreset(10);
    });

    expect(result.current.goalPages).toBe(10);
  });

  it("rejeita meta fora do livro e não grava o valor inválido", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    act(() => {
      result.current.onBookChange("book-1");
    });
    act(() => {
      result.current.onGoalInputChange("201");
    });
    act(() => {
      result.current.onGoalSubmit();
    });

    expect(result.current.goalPages).toBeNull();
    expect(result.current.inputError).toContain("entre 1 e 200");
  });

  it("expõe falha ao carregar livros em leitura", async () => {
    mockGetAll.mockRejectedValue(new Error("books failed"));
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.booksError).toBe(true));

    expect(result.current.books).toEqual([]);
  });

  it("descarta sessão curta demais sem abrir o resumo", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.booksLoading).toBe(false));

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));

    act(() => {
      result.current.onStart();
    });
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    act(() => {
      result.current.onFinishSession();
    });

    expect(result.current.summary).toBeNull();
    expect(result.current.status).toBe("idle");
    expect(result.current.canFinish).toBe(false);
  });

  it("reabre o resumo com a duração efetiva da sessão finalizada", async () => {
    window.localStorage.setItem(
      "nosso-tbr:focus:pages:user-1",
      JSON.stringify({ "book-1": 30 }),
    );
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        mode: "stopwatch",
        status: "finished",
        startedAt: null,
        endsAt: null,
        accumulatedSeconds: 180,
        durationSeconds: 1500,
        selectedBookId: "book-1",
        goalPages: null,
        targetPage: null,
        muted: false,
        updatedAt: new Date().toISOString(),
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.summary).not.toBeNull());
    expect(result.current.summary?.durationSeconds).toBe(180);
    expect(result.current.suggestedPage).toBe(33);
  });

  it("mantém a duração efetiva do cronômetro depois de encerrar e recarregar", async () => {
    const { result, unmount } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.booksLoading).toBe(false));

    act(() => {
      result.current.onModeChange("stopwatch");
    });
    act(() => {
      result.current.onBookChange("book-1");
    });

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));

    act(() => {
      result.current.onStart();
    });
    act(() => {
      vi.advanceTimersByTime(180_000);
    });
    act(() => {
      result.current.onFinishSession();
    });

    expect(result.current.summary?.durationSeconds).toBe(180);

    const stored = JSON.parse(
      window.localStorage.getItem("nosso-tbr:focus:active:user-1") ?? "null",
    ) as { accumulatedSeconds: number; durationSeconds: number; status: string };

    expect(stored).toMatchObject({
      status: "finished",
      accumulatedSeconds: 180,
      durationSeconds: 1500,
    });

    unmount();
    vi.useRealTimers();

    const remounted = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() =>
      expect(remounted.result.current.summary?.durationSeconds).toBe(180),
    );
    expect(remounted.result.current.suggestedPage).toBe(4);
  });

  it("não deixa reinício, modo ou livro apagarem a sessão finalizada antes do resumo", async () => {
    const otherBook = { ...book, id: "book-2", title: "Duna" };
    mockGetAll.mockResolvedValue({ data: [book, otherBook], total: 2 });

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(2));

    act(() => {
      result.current.onBookChange("book-1");
    });

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));

    act(() => {
      result.current.onStart();
    });
    act(() => {
      vi.advanceTimersByTime(90_000);
    });
    act(() => {
      result.current.onFinishSession();
    });

    expect(result.current.status).toBe("finished");
    expect(result.current.summary?.book?.id).toBe("book-1");

    act(() => {
      result.current.onStart();
    });
    act(() => {
      result.current.onReset();
    });
    act(() => {
      result.current.onModeChange("stopwatch");
    });
    act(() => {
      result.current.onBookChange("book-2");
    });

    expect(result.current.status).toBe("finished");
    expect(result.current.mode).toBe("timer");
    expect(result.current.book?.id).toBe("book-1");
    expect(result.current.summary?.book?.id).toBe("book-1");

    const stored = JSON.parse(
      window.localStorage.getItem("nosso-tbr:focus:active:user-1") ?? "null",
    ) as {
      status: string;
      mode: string;
      selectedBookId: string | null;
      accumulatedSeconds: number;
    } | null;

    expect(stored).toMatchObject({
      status: "finished",
      mode: "timer",
      selectedBookId: "book-1",
      accumulatedSeconds: 90,
    });
  });
});
