import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUserStore } from "@/stores/userStore";
import type { User } from "@/types/user.types";

const { mockGetAll } = vi.hoisted(() => ({
  mockGetAll: vi.fn(),
}));

vi.mock("@/services/books/books.service", () => ({
  BookService: class {
    getAll = mockGetAll;
  },
}));

import { useFocusBooks } from "./useFocusBooks";

const reader = { id: "user-1" } as User;

const book = {
  id: "book-1",
  title: "O nome do vento",
  author: "Patrick Rothfuss",
  authorIds: ["author-1"],
  authorId: "author-1",
  image_url: "https://example.com/capa.jpg",
  pages: 200,
  status: "reading",
  readerIds: ["user-1"],
  chosen_by: "user-1",
  user_id: "user-1",
  start_date: "2026-01-01",
  gender: "Fantasia",
  is_reread: false,
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useFocusBooks", () => {
  beforeEach(() => {
    mockGetAll.mockReset();
    mockGetAll.mockResolvedValue({ data: [book], total: 1 });
    useUserStore.setState({ user: reader });
  });

  it("não consulta livros sem sessão", async () => {
    useUserStore.setState({ user: null });

    const { result } = renderHook(() => useFocusBooks({}), { wrapper });

    expect(result.current.books).toEqual([]);
    expect(mockGetAll).not.toHaveBeenCalled();
  });

  it("pede só os livros em leitura do leitor logado", async () => {
    const { result } = renderHook(() => useFocusBooks({}), { wrapper });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    expect(mockGetAll).toHaveBeenCalledWith({
      relationshipUserValues: ["user-1"],
      filters: expect.objectContaining({
        status: ["reading"],
        view: "todos",
      }),
      page: 0,
      pageSize: 48,
    });
  });

  it("limita a página atual ao total do livro e ignora id inválido", async () => {
    mockGetAll.mockResolvedValue({
      data: [
        { ...book, author: "" },
        { ...book, id: 12, title: "Sem id" },
      ],
      total: 2,
    });

    const { result } = renderHook(() => useFocusBooks({ "book-1": 250 }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.books).toHaveLength(1));

    expect(result.current.books[0]).toMatchObject({
      id: "book-1",
      author: "Autor desconhecido",
      currentPage: 200,
    });
  });

  it("usa a página 1 quando o livro ainda não tem progresso salvo", async () => {
    const { result } = renderHook(() => useFocusBooks({}), { wrapper });

    await waitFor(() => expect(result.current.books[0]?.currentPage).toBe(1));
  });

  it("expõe o erro da consulta sem inventar livros", async () => {
    mockGetAll.mockRejectedValue(new Error("books failed"));

    const { result } = renderHook(() => useFocusBooks({}), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(result.current.books).toEqual([]);
  });

  it("busca o livro selecionado quando ele não está na lista de leitura", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          return { data: [book], total: 1 };
        }

        return { data: [], total: 49 };
      },
    );

    const { result } = renderHook(() => useFocusBooks({}, "book-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.books[0]?.id).toBe("book-1"));
    expect(mockGetAll).toHaveBeenCalledWith({
      bookId: "book-1",
      relationshipUserValues: ["user-1"],
      page: 0,
      pageSize: 1,
    });
  });

  it("expõe o erro quando o livro da sessão não vem na lista e a busca pelo id falha", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          throw new Error("selected book failed");
        }

        return { data: [], total: 49 };
      },
    );

    const { result } = renderHook(() => useFocusBooks({}, "book-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.books).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it("mantém o carregamento enquanto a busca do livro da sessão não termina", async () => {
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

    const { result } = renderHook(() => useFocusBooks({}, "book-1"), {
      wrapper,
    });

    await waitFor(() =>
      expect(mockGetAll).toHaveBeenCalledWith(
        expect.objectContaining({ bookId: "book-1" }),
      ),
    );

    expect(result.current.isLoading).toBe(true);
    expect(result.current.isError).toBe(false);
    expect(result.current.books).toEqual([]);

    await act(async () => {
      resolveSelected({ data: [book], total: 1 });
    });

    await waitFor(() => expect(result.current.books[0]?.id).toBe("book-1"));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
  });

  it("não marca erro quando a busca pelo id confirma que o livro não existe", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          return { data: [], total: 0 };
        }

        return { data: [], total: 49 };
      },
    );

    const { result } = renderHook(() => useFocusBooks({}, "book-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.isError).toBe(false);
    expect(result.current.books).toEqual([]);
  });

  it("não busca o livro da sessão quando ele já está na lista", async () => {
    const { result } = renderHook(() => useFocusBooks({}, "book-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.books[0]?.id).toBe("book-1"));

    expect(mockGetAll).toHaveBeenCalledTimes(1);
    expect(mockGetAll).not.toHaveBeenCalledWith(
      expect.objectContaining({ bookId: "book-1" }),
    );
    expect(result.current.isError).toBe(false);
  });

  it("mantém o livro da sessão quando a lista de leitura falha", async () => {
    mockGetAll.mockImplementation(
      async (params?: { bookId?: string }) => {
        if (params?.bookId === "book-1") {
          return { data: [book], total: 1 };
        }

        throw new Error("books failed");
      },
    );

    const { result } = renderHook(() => useFocusBooks({}, "book-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.books[0]?.id).toBe("book-1"));
    expect(result.current.isError).toBe(false);
  });
});
