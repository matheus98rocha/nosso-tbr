import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useQuery } from "@tanstack/react-query";

import { useReadingYears } from "@/hooks/useReadingYears";

import { usePersonalReadingRanking } from "./usePersonalReadingRanking";

vi.mock("@tanstack/react-query", () => ({
  useQuery: vi.fn(),
}));

vi.mock("@/hooks/useReadingYears", () => ({
  useReadingYears: vi.fn(),
}));

vi.mock("@/stores/userStore", () => ({
  useUserStore: (selector: (state: { user: { id: string } }) => unknown) =>
    selector({ user: { id: "reader-1" } }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

vi.mock("sonner", () => ({
  toast: vi.fn(),
}));

const mockUseQuery = vi.mocked(useQuery);
const mockUseReadingYears = vi.mocked(useReadingYears);

const rows = Array.from({ length: 7 }, (_, index) => ({
  id: `item-${index + 1}`,
  label: `Item ${index + 1}`,
  booksRead: 7 - index,
  totalPages: (7 - index) * 100,
}));

function baseQueryResult(
  overrides: Partial<ReturnType<typeof useQuery>> = {},
): ReturnType<typeof useQuery> {
  return {
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    isFetching: false,
    ...overrides,
  } as ReturnType<typeof useQuery>;
}

describe("usePersonalReadingRanking", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseReadingYears.mockReturnValue({
      data: [2026],
      isLoading: false,
    } as ReturnType<typeof useReadingYears>);
    mockUseQuery.mockReturnValue(baseQueryResult({ data: rows }));
  });

  it("mostra no máximo cinco itens na primeira página", () => {
    const { result } = renderHook(() => usePersonalReadingRanking("author"));

    expect(result.current.pageRows).toHaveLength(5);
    expect(result.current.pageRows.map((row) => row.rank)).toEqual([
      1, 2, 3, 4, 5,
    ]);
    expect(result.current.totalPages).toBe(2);
  });

  it("mostra os itens restantes na página seguinte", () => {
    const { result } = renderHook(() => usePersonalReadingRanking("genre"));

    act(() => {
      result.current.setPage(1);
    });

    expect(result.current.pageRows).toHaveLength(2);
    expect(result.current.pageRows.map((row) => row.rank)).toEqual([6, 7]);
  });

  it("separa o cache pelo leitor logado e atualiza ao abrir a tela", () => {
    renderHook(() => usePersonalReadingRanking("author"));

    expect(mockUseQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: ["statistics", "author-ranking", "reader-1", "all"],
        enabled: true,
        staleTime: 0,
        refetchOnMount: "always",
      }),
    );
  });

  it("volta para a primeira página ao trocar o período", () => {
    const { result } = renderHook(() => usePersonalReadingRanking("author"));

    act(() => {
      result.current.setPage(1);
    });
    act(() => {
      result.current.handleSelectYear(2026);
    });

    expect(result.current.page).toBe(0);
    expect(result.current.selectedYear).toBe(2026);
  });
});
