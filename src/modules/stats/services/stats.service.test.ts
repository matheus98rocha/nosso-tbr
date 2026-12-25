import { beforeEach, describe, expect, it, vi } from "vitest";

import { StatsService } from "./stats.service";

type FollowersTable = "following" | "followers";

function createSupabaseMock(opts: {
  userId: string | null;
  followingIds?: string[];
  followerIds?: string[];
  leaderboardRows?: Array<{
    reader_id: string;
    display_name: string;
    books_read: number;
    total_pages: number;
  }>;
}) {
  const rpc = vi.fn().mockResolvedValue({
    data: opts.leaderboardRows ?? [],
    error: null,
  });

  const from = vi.fn((table: string) => {
    if (table !== "user_followers") {
      throw new Error(`unexpected table ${table}`);
    }

    let mode: FollowersTable = "following";

    const chain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn((column: string) => {
        if (column === "follower_id") mode = "following";
        if (column === "following_id") mode = "followers";
        return Promise.resolve({
          data:
            mode === "following"
              ? (opts.followingIds ?? []).map((id) => ({ following_id: id }))
              : (opts.followerIds ?? []).map((id) => ({ follower_id: id })),
          error: null,
        });
      }),
    };

    return chain;
  });

  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: opts.userId ? { id: opts.userId } : null },
      }),
    },
    from,
    rpc,
  };
}

const yearlyStatsRow = {
  year: 2026,
  total_books: 2,
  most_read_author: "Autor Longo",
  most_read_genre: "fantasy",
  total_pages: 2000,
  most_productive_month: "December",
  longest_book_title: "Longo 1",
  longest_book_pages: 1000,
  avg_pages_per_book: 1000,
};

describe("StatsService.getByReader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps the page-ranked author and genre from the stats rpc", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [yearlyStatsRow],
      error: null,
    });
    const service = new StatsService({ rpc } as never);

    await expect(service.getByReader("reader-1")).resolves.toEqual([
      {
        year: 2026,
        totalBooks: 2,
        mostReadAuthor: "Autor Longo",
        mostReadGenre: "fantasy",
        totalPages: 2000,
        mostProductiveMonth: "December",
        longestBookTitle: "Longo 1",
        longestBookPages: 1000,
        avgPagesPerBook: 1000,
      },
    ]);
    expect(rpc).toHaveBeenCalledWith("get_reading_stats_by_reader", {
      reader_input: "reader-1",
    });
  });

  it("returns empty when the stats rpc payload is null", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: null,
    });
    const service = new StatsService({ rpc } as never);

    await expect(service.getByReader("reader-1")).resolves.toEqual([]);
  });

  it("throws when the stats rpc fails", async () => {
    const rpcError = { message: "stats failed" };
    const rpc = vi.fn().mockResolvedValue({
      data: null,
      error: rpcError,
    });
    const service = new StatsService({ rpc } as never);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(service.getByReader("reader-1")).rejects.toEqual(rpcError);
    consoleError.mockRestore();
  });
});

describe("StatsService.getReadingLeaderboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns empty when viewer follows nobody, even if others follow them", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      followingIds: [],
      followerIds: ["fan"],
      leaderboardRows: [
        {
          reader_id: "me",
          display_name: "Me",
          books_read: 3,
          total_pages: 100,
        },
        {
          reader_id: "fan",
          display_name: "Fan",
          books_read: 5,
          total_pages: 200,
        },
      ],
    });

    const service = new StatsService(supabase as never);
    const result = await service.getReadingLeaderboard();

    expect(result).toEqual([]);
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it("keeps self and people the viewer follows, including one-way follows", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      followingIds: ["peer", "one-way"],
      followerIds: ["peer", "fan"],
      leaderboardRows: [
        {
          reader_id: "stranger",
          display_name: "Stranger",
          books_read: 99,
          total_pages: 999,
        },
        {
          reader_id: "fan",
          display_name: "Fan",
          books_read: 8,
          total_pages: 800,
        },
        {
          reader_id: "peer",
          display_name: "Peer",
          books_read: 4,
          total_pages: 400,
        },
        {
          reader_id: "one-way",
          display_name: "One Way",
          books_read: 3,
          total_pages: 300,
        },
        {
          reader_id: "me",
          display_name: "Me",
          books_read: 2,
          total_pages: 200,
        },
      ],
    });

    const service = new StatsService(supabase as never);
    const result = await service.getReadingLeaderboard(2024);

    expect(supabase.rpc).toHaveBeenCalledWith("get_reading_leaderboard", {
      year_input: 2024,
    });
    expect(result.map((row) => row.readerId)).toEqual([
      "peer",
      "one-way",
      "me",
    ]);
  });

  it("returns empty when there is no authenticated user", async () => {
    const supabase = createSupabaseMock({ userId: null });
    const service = new StatsService(supabase as never);

    await expect(service.getReadingLeaderboard()).resolves.toEqual([]);
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
});

describe("StatsService personal rankings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps the author ranking for the signed-in reader", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      leaderboardRows: [],
    });
    supabase.rpc.mockResolvedValue({
      data: [
        {
          author_name: "Autor Longo",
          books_read: 2,
          total_pages: 2000,
        },
      ],
      error: null,
    });

    const service = new StatsService(supabase as never);
    const result = await service.getMyAuthorReadingRanking(2026);

    expect(supabase.rpc).toHaveBeenCalledWith("get_my_author_reading_ranking", {
      year_input: 2026,
    });
    expect(result).toEqual([
      {
        id: "Autor Longo",
        label: "Autor Longo",
        booksRead: 2,
        totalPages: 2000,
      },
    ]);
  });

  it("maps genre values to labels", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      leaderboardRows: [],
    });
    supabase.rpc.mockResolvedValue({
      data: [
        {
          gender: "fantasy",
          books_read: 2,
          total_pages: 2000,
        },
      ],
      error: null,
    });

    const service = new StatsService(supabase as never);
    const result = await service.getMyGenreReadingRanking();

    expect(supabase.rpc).toHaveBeenCalledWith("get_my_genre_reading_ranking", {
      year_input: undefined,
    });
    expect(result[0]?.label).toBe("Fantasia");
  });

  it("trata ranking nulo como lista vazia e converte totais em texto", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      leaderboardRows: [],
    });
    supabase.rpc.mockResolvedValueOnce({
      data: null,
      error: null,
    });

    const service = new StatsService(supabase as never);
    await expect(service.getMyAuthorReadingRanking()).resolves.toEqual([]);

    supabase.rpc.mockResolvedValueOnce({
      data: [
        {
          author_name: "Autor Longo",
          books_read: "2",
          total_pages: "2000",
        },
      ],
      error: null,
    });

    await expect(service.getMyAuthorReadingRanking(2026)).resolves.toEqual([
      {
        id: "Autor Longo",
        label: "Autor Longo",
        booksRead: 2,
        totalPages: 2000,
      },
    ]);
  });

  it("mantém o valor bruto quando o gênero não tem rótulo", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      leaderboardRows: [],
    });
    supabase.rpc.mockResolvedValue({
      data: [
        {
          gender: "unknown_genre",
          books_read: "1",
          total_pages: "120",
        },
      ],
      error: null,
    });

    const service = new StatsService(supabase as never);
    await expect(service.getMyGenreReadingRanking()).resolves.toEqual([
      {
        id: "unknown_genre",
        label: "unknown_genre",
        booksRead: 1,
        totalPages: 120,
      },
    ]);
  });

  it("propaga erro das RPCs de ranking pessoal", async () => {
    const supabase = createSupabaseMock({
      userId: "me",
      leaderboardRows: [],
    });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    supabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "author ranking failed" },
    });

    const service = new StatsService(supabase as never);
    await expect(service.getMyAuthorReadingRanking()).rejects.toEqual({
      message: "author ranking failed",
    });

    supabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "genre ranking failed" },
    });
    await expect(service.getMyGenreReadingRanking()).rejects.toEqual({
      message: "genre ranking failed",
    });
    consoleError.mockRestore();
  });
});
