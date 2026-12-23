import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { REVIEWS_PATH } from "@/lib/routes/reviews";
import { useUserStore } from "@/stores/userStore";
import { nextNavigationTestState } from "@/test/nextNavigationTestState";
import type { User } from "@/types/user.types";

import { useReviewsScreen } from "./useReviewsScreen";

const { feedState, useReviewFeed, useUnreadReviewsNotice, getFollowingIds } =
  vi.hoisted(() => ({
    feedState: {
      reviews: [] as { id: string }[],
      isLoading: false,
      isFetching: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    },
    useReviewFeed: vi.fn(),
    useUnreadReviewsNotice: vi.fn(() => ({ hasUnread: false, unreadIds: [] })),
    getFollowingIds: vi.fn(),
  }));

vi.mock("./useReviewFeed", () => ({
  useReviewFeed,
}));

vi.mock("./useUnreadReviewsNotice", () => ({
  useUnreadReviewsNotice,
}));

vi.mock("@/services/userSocial/userSocial.service", () => ({
  UserSocialService: class {
    getFollowingIds = getFollowingIds;
  },
}));

const reader = { id: "reader-1" } as User;

function renderScreen() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useReviewsScreen(), { wrapper });
}

describe("useReviewsScreen", () => {
  beforeEach(() => {
    feedState.reviews = [{ id: "review-1" }, { id: "review-2" }];
    feedState.isLoading = false;
    feedState.isFetching = false;
    feedState.isError = false;
    useReviewFeed.mockReset();
    useReviewFeed.mockImplementation(() => feedState);
    useUnreadReviewsNotice.mockClear();
    getFollowingIds.mockReset();
    getFollowingIds.mockResolvedValue(["ana"]);
    useUserStore.setState({ user: reader });
    nextNavigationTestState.pathname = REVIEWS_PATH;
    nextNavigationTestState.searchParamsSerialized = "";
  });

  it("só pede para marcar o feed como lido na Geral já carregada", async () => {
    const { result } = renderScreen();

    await waitFor(() => {
      expect(result.current.tab).toBe("geral");
    });

    expect(useReviewFeed).toHaveBeenCalledWith("all");
    expect(useUnreadReviewsNotice).toHaveBeenCalledWith({
      markSeen: true,
      loadedReviewIds: ["review-1", "review-2"],
    });
  });

  it("não marca o feed como lido nas abas Seguindo e Minhas", async () => {
    nextNavigationTestState.searchParamsSerialized = "aba=seguindo";
    const following = renderScreen();

    await waitFor(() => {
      expect(following.result.current.tab).toBe("seguindo");
    });

    expect(useReviewFeed).toHaveBeenCalledWith("following");
    expect(useUnreadReviewsNotice).toHaveBeenCalledWith({
      markSeen: false,
      loadedReviewIds: ["review-1", "review-2"],
    });
    following.unmount();

    useUnreadReviewsNotice.mockClear();
    nextNavigationTestState.searchParamsSerialized = "aba=minhas";
    const mine = renderScreen();

    await waitFor(() => {
      expect(mine.result.current.tab).toBe("minhas");
    });

    expect(useReviewFeed).toHaveBeenCalledWith("mine");
    expect(useUnreadReviewsNotice).toHaveBeenCalledWith({
      markSeen: false,
      loadedReviewIds: ["review-1", "review-2"],
    });
  });

  it("não marca o feed como lido enquanto a Geral carrega ou falha", async () => {
    feedState.isLoading = true;
    const loading = renderScreen();

    await waitFor(() => {
      expect(loading.result.current.feed.isLoading).toBe(true);
    });

    expect(useUnreadReviewsNotice).toHaveBeenCalledWith({
      markSeen: false,
      loadedReviewIds: ["review-1", "review-2"],
    });
    loading.unmount();

    useUnreadReviewsNotice.mockClear();
    feedState.isLoading = false;
    feedState.isError = true;
    const failed = renderScreen();

    await waitFor(() => {
      expect(failed.result.current.feed.isError).toBe(true);
    });

    expect(useUnreadReviewsNotice).toHaveBeenCalledWith({
      markSeen: false,
      loadedReviewIds: ["review-1", "review-2"],
    });
    failed.unmount();

    useUnreadReviewsNotice.mockClear();
    feedState.isError = false;
    feedState.isFetching = true;
    const fetching = renderScreen();

    await waitFor(() => {
      expect(fetching.result.current.feed.isFetching).toBe(true);
    });

    expect(useUnreadReviewsNotice).toHaveBeenCalledWith({
      markSeen: false,
      loadedReviewIds: ["review-1", "review-2"],
    });
  });

  it("só considera que o leitor não segue ninguém depois da lista vazia", async () => {
    getFollowingIds.mockResolvedValue([]);
    const { result } = renderScreen();

    expect(result.current.followsNobody).toBe(false);

    await waitFor(() => {
      expect(result.current.followsNobody).toBe(true);
    });
  });
});
