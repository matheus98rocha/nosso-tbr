import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useUserStore } from "@/stores/userStore";
import type { User } from "@/types/user.types";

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
const newer = { id: "review-new", createdAt: "2026-12-03T10:00:00.000Z" };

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
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(result.current.hasUnread).toBe(true);
    });
  });

  it("não marca novidade quando não há resenha pendente", async () => {
    listUnreadReviewCursors.mockResolvedValue([]);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const { result } = renderNotice(queryClient);

    await waitFor(() => {
      expect(listUnreadReviewCursors).toHaveBeenCalled();
    });

    expect(result.current.hasUnread).toBe(false);
  });

  it("só marca o feed como lido depois que todas as resenhas novas apareceram", async () => {
    listUnreadReviewCursors.mockResolvedValue([newer]);
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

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
});
