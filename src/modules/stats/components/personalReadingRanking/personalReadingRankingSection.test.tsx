import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePersonalReadingRanking } from "@/modules/stats/hooks/usePersonalReadingRanking";
import type { PersonalReadingRankingEntry } from "@/modules/stats/types/stats.types";

import { PersonalReadingRankingSection } from "./personalReadingRankingSection";

vi.mock("@/modules/stats/hooks/usePersonalReadingRanking", () => ({
  usePersonalReadingRanking: vi.fn(),
}));

const pageRows: PersonalReadingRankingEntry[] = Array.from(
  { length: 5 },
  (_, index) => ({
    id: `author-${index + 1}`,
    label: `Autor ${index + 1}`,
    booksRead: 5 - index,
    totalPages: (5 - index) * 200,
    rank: index + 1,
  }),
);

const ranked: PersonalReadingRankingEntry[] = [
  ...pageRows,
  {
    id: "author-6",
    label: "Autor 6",
    booksRead: 1,
    totalPages: 50,
    rank: 6,
  },
];

function stubMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("(min-width: 640px)"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("PersonalReadingRankingSection", () => {
  beforeEach(() => {
    stubMatchMedia();
    HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.mocked(usePersonalReadingRanking).mockReturnValue({
      ranked,
      pageRows,
      page: 0,
      totalPages: 2,
      selectedYear: undefined,
      yearOptions: [2026],
      metric: "pages",
      isLoading: false,
      isFetching: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
      handleSelectYear: vi.fn(),
      handleSetMetric: vi.fn(),
      handleSetPage: vi.fn(),
      setPage: vi.fn(),
    });
  });

  it("exibe o ranking de autores com até cinco linhas e paginação", () => {
    render(<PersonalReadingRankingSection kind="author" />);

    expect(screen.getByText("Ranking de autores")).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(6);
    expect(within(table).getByText("Autor 1")).toBeInTheDocument();
    expect(within(table).getByText("Autor 5")).toBeInTheDocument();
    expect(within(table).queryByText("Autor 6")).not.toBeInTheDocument();
    expect(screen.getByRole("navigation")).toBeInTheDocument();
  });

  it("exibe o ranking de gêneros", () => {
    render(<PersonalReadingRankingSection kind="genre" />);

    expect(screen.getByText("Ranking de gêneros")).toBeInTheDocument();
  });
});
