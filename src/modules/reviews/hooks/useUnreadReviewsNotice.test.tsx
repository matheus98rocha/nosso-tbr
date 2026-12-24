import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUserStore } from "@/stores/userStore";
import type { User } from "@/types/user.types";

import { reviewQueryKeys } from "../utils";
import { useUnreadReviewsNotice } from "./useUnreadReviewsNotice";

const { listUnreadReviewCursors, markReviewFeedSeen } = vi.hoisted(() => ({
  listUnreadReviewCursors: vi.fn(),
  markReviewFeedSeen: vi.fn(),
}));

vi.mock("../services", () => ({
  ReviewsService: class {
    listUnreadReviewCursors = listUnreadReviewCursors;
    markReviewFeedSeen = markReviewFeedSeen;
  },
}));

const reader = { id: "reader-1" } as User;
const otherReader = { id: "reader-2" } as User;
const newer = { id: "review-new", createdAt: "2026-12-03T10:00:00.000Z" };

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

function renderNotice(
  queryClient: QueryClient,
  options?: { markSeen?: boolean; loadedReviewIds?: string[] },
) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useUnreadReviewsNotice(options), { wrapper });
}

describe("useUnreadReviewsNotice", () => {
  beforeEach(() => {
    listUnreadReviewCursors.mockReset();
    markReviewFeedSeen.mockReset();
    markReviewFeedSeen.mockResolvedValue(undefined);
    useUserStore.setState({ user: reader });
  });

  it("marca novidade quando o banco devolve resenha não lida", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(result.current.hasUnread).toBe(true);
    });
  });

  it("não marca novidade quando não há resenha pendente", async () => {
    listUnreadReviewCursors.mockResolvedValue([]);
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(listUnreadReviewCursors).toHaveBeenCalled();
    });

    expect(result.current.hasUnread).toBe(false);
  });

  it("não consulta o banco nem marca novidade sem sessão", async () => {
    useUserStore.setState({ user: null });
    listUnreadReviewCursors.mockResolvedValue([newer]);
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient);

    expect(result.current.hasUnread).toBe(false);
    expect(listUnreadReviewCursors).not.toHaveBeenCalled();
    expect(markReviewFeedSeen).not.toHaveBeenCalled();
  });

  it("não marca novidade quando a consulta falha", async () => {
    listUnreadReviewCursors.mockRejectedValue(new Error("rpc failed"));
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(listUnreadReviewCursors).toHaveBeenCalled();
    });

    expect(result.current.hasUnread).toBe(false);
    expect(markReviewFeedSeen).not.toHaveBeenCalled();
  });

  it("só marca o feed como lido depois que todas as resenhas novas apareceram", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    const queryClient = createQueryClient();

    const pending = renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [],
    });

    await waitFor(() => {
      expect(pending.result.current.hasUnread).toBe(true);
    });
    expect(markReviewFeedSeen).not.toHaveBeenCalled();
    pending.unmount();

    renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [newer.id],
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });
    expect(markReviewFeedSeen).toHaveBeenCalledWith(newer);
  });

  it("não repete a marcação quando a RPC falha", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    markReviewFeedSeen.mockRejectedValue(new Error("falhou"));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [newer.id],
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });

    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
  });

  it("não marca o feed como lido no ícone, mesmo com as resenhas já carregadas", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient, {
      loadedReviewIds: [newer.id],
    });

    await waitFor(() => {
      expect(result.current.hasUnread).toBe(true);
    });

    expect(markReviewFeedSeen).not.toHaveBeenCalled();
  });

  it("esconde o aviso depois de marcar o feed como lido", async () => {
    listUnreadReviewCursors
      .mockResolvedValueOnce([newer])
      .mockResolvedValueOnce([]);
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [newer.id],
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(result.current.hasUnread).toBe(false);
    });
  });

  it("mantém o aviso quando falha ao marcar o feed como lido", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    markReviewFeedSeen.mockRejectedValue(new Error("mark failed"));
    const queryClient = createQueryClient();

    const { result } = renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [newer.id],
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });

    expect(result.current.hasUnread).toBe(true);
  });

  it("não reaproveita o aviso em cache de outra conta", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 120_000, refetchOnMount: false },
        mutations: { retry: false },
      },
    });
    queryClient.setQueryData(reviewQueryKeys.unreadNotice(reader.id), {
      cursors: [newer],
      complete: true,
    });
    useUserStore.setState({ user: otherReader });
    listUnreadReviewCursors.mockResolvedValue([]);

    const { result } = renderNotice(queryClient);

    expect(result.current.hasUnread).toBe(false);

    await waitFor(() => {
      expect(listUnreadReviewCursors).toHaveBeenCalled();
    });

    expect(result.current.hasUnread).toBe(false);
    expect(
      queryClient.getQueryData(reviewQueryKeys.unreadNotice(reader.id)),
    ).toEqual({ cursors: [newer], complete: true });
  });

  it("esconde o aviso da conta anterior enquanto a próxima ainda carrega", async () => {
    listUnreadReviewCursors.mockResolvedValueOnce([newer]);
    const queryClient = createQueryClient();
    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(result.current.hasUnread).toBe(true);
    });

    let resolveNext: (value: typeof newer[]) => void = () => undefined;
    listUnreadReviewCursors.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveNext = resolve;
        }),
    );

    act(() => {
      useUserStore.setState({ user: otherReader });
    });

    expect(result.current.hasUnread).toBe(false);

    await act(async () => {
      resolveNext([]);
    });

    await waitFor(() => {
      expect(result.current.hasUnread).toBe(false);
    });
  });

  it("marca o feed como lido quando a página cheia de 200 é o conjunto completo", async () => {
    const page = Array.from({ length: 200 }, (_, index) => ({
      id: `review-${String(index).padStart(3, "0")}`,
      createdAt: `2026-12-03T10:${String(Math.floor(index / 60)).padStart(2, "0")}:${String(index % 60).padStart(2, "0")}.000Z`,
    })).reverse();
    listUnreadReviewCursors
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce([]);
    const queryClient = createQueryClient();

    renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: page.map((cursor) => cursor.id),
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });
    expect(listUnreadReviewCursors).toHaveBeenNthCalledWith(1, 200, null);
    expect(listUnreadReviewCursors).toHaveBeenNthCalledWith(2, 200, page[199]);
    expect(markReviewFeedSeen).toHaveBeenCalledWith(page[0]);
  });

  it("não marca o feed enquanto ainda houver página seguinte de não lidas", async () => {
    const firstPage = Array.from({ length: 200 }, (_, index) => ({
      id: `review-a-${index}`,
      createdAt: `2026-12-04T10:00:${String(index % 60).padStart(2, "0")}.000Z`,
    }));
    const secondPage = Array.from({ length: 200 }, (_, index) => ({
      id: `review-b-${index}`,
      createdAt: `2026-12-03T10:00:${String(index % 60).padStart(2, "0")}.000Z`,
    }));
    listUnreadReviewCursors.mockImplementation(
      (_limit: number, before: { id: string } | null) => {
        if (!before) return Promise.resolve(firstPage);
        if (before.id === firstPage[199]?.id) return Promise.resolve(secondPage);
        return Promise.resolve([]);
      },
    );
    const queryClient = createQueryClient();

    const pending = renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: firstPage.map((cursor) => cursor.id),
    });

    await waitFor(() => {
      expect(pending.result.current.hasUnread).toBe(true);
    });
    expect(markReviewFeedSeen).not.toHaveBeenCalled();
    pending.unmount();

    renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [
        ...firstPage.map((cursor) => cursor.id),
        ...secondPage.map((cursor) => cursor.id),
      ],
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });
    expect(markReviewFeedSeen).toHaveBeenCalledWith(firstPage[0]);
  });

  it("esconde o aviso ao sair da conta e não consulta de novo", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    const queryClient = createQueryClient();
    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(result.current.hasUnread).toBe(true);
    });

    act(() => {
      useUserStore.setState({ user: null });
    });

    expect(result.current.hasUnread).toBe(false);
    expect(listUnreadReviewCursors).toHaveBeenCalledTimes(1);
    expect(markReviewFeedSeen).not.toHaveBeenCalled();
  });

  it("não marca o feed como lido enquanto a consulta ainda carrega", async () => {
    let resolveUnread: (value: typeof newer[]) => void = () => undefined;
    listUnreadReviewCursors.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUnread = resolve;
        }),
    );
    const queryClient = createQueryClient();

    renderNotice(queryClient, {
      markSeen: true,
      loadedReviewIds: [newer.id],
    });

    expect(markReviewFeedSeen).not.toHaveBeenCalled();

    await act(async () => {
      resolveUnread([newer]);
    });

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });
  });

  it("não dispara outra marcação enquanto a anterior ainda está em andamento", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    let resolveMark: () => void = () => undefined;
    markReviewFeedSeen.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveMark = resolve;
        }),
    );
    const queryClient = createQueryClient();

    const { rerender } = renderHook(
      ({ loadedReviewIds }: { loadedReviewIds: string[] }) =>
        useUnreadReviewsNotice({ markSeen: true, loadedReviewIds }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
        initialProps: { loadedReviewIds: [newer.id] },
      },
    );

    await waitFor(() => {
      expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);
    });

    rerender({ loadedReviewIds: [newer.id, "review-extra"] });

    expect(markReviewFeedSeen).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveMark();
    });
  });
});
