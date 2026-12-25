import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const from = vi.fn();
const getUser = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    rpc,
    from,
    auth: {
      getUser,
    },
  }),
}));

import { ReviewsService } from "@/modules/reviews/services";

function mineRowQuery(result: { data: unknown; error: { message: string } | null }) {
  const chain = {
    select: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  return chain;
}

describe("ReviewsService", () => {
  beforeEach(() => {
    rpc.mockReset();
    from.mockReset();
    getUser.mockReset();
    getUser.mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    });
  });

  it("pede a página seguinte pelo cursor e marca a resenha editada", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          id: "review-1",
          user_id: "author-1",
          author_display_name: "Ana",
          author_avatar_seed: "seed",
          book_id: "book-1",
          book_title: "O Hobbit",
          book_image_url: null,
          book_authors: "Tolkien",
          stars: 5,
          content: "Bom",
          reading_status: "finished",
          created_at: "2026-11-01T00:00:00.000Z",
          updated_at: "2026-11-02T00:00:00.000Z",
          like_count: "2",
          dislike_count: 0,
          comment_count: 1,
          user_reaction: "like",
          book_is_solo: true,
        },
      ],
      error: null,
    });

    const page = await new ReviewsService().listFeed(
      "following",
      { createdAt: "2026-11-03T00:00:00.000Z", id: "review-0" },
      "user-1",
      10,
    );

    expect(rpc).toHaveBeenCalledWith("get_review_feed", {
      p_scope: "following",
      p_limit: 10,
      p_before_created_at: "2026-11-03T00:00:00.000Z",
      p_before_id: "review-0",
    });
    expect(page.reviews[0]).toMatchObject({
      authorDisplayName: "Ana",
      readingStatus: "finished",
      edited: true,
      likeCount: 2,
      userReaction: "like",
      isOwn: false,
      bookIsSolo: true,
    });
    expect(page.nextCursor).toBeNull();
  });

  it("lista só os livros em que a pessoa participa", async () => {
    const query = {
      or: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          {
            id: "book-1",
            title: "Meu livro",
            status: "paused",
            image_url: null,
            readers: ["user-1"],
            chosen_by: "user-1",
            user_id: "user-1",
            author: { name: "Autora" },
          },
          {
            id: "book-2",
            title: "De outra pessoa",
            status: "reading",
            image_url: null,
            readers: ["other"],
            chosen_by: "other",
            user_id: "other",
            author: { name: "Outro" },
          },
        ],
        error: null,
      }),
    };
    from.mockReturnValue({ select: vi.fn(() => query) });

    const books = await new ReviewsService().listParticipatingBooks(["book-1"]);

    expect(books).toEqual([
      {
        id: "book-1",
        title: "Meu livro",
        author: "Autora",
        imageUrl: null,
        status: "paused",
        isSolo: true,
        hasReview: true,
      },
    ]);
  });

  it("lista resenhas não lidas e marca o feed como visto pelas RPCs", async () => {
    rpc.mockResolvedValueOnce({
      data: [{ id: "review-2", created_at: "2026-12-03T10:00:00.000Z" }],
      error: null,
    });

    const unread = await new ReviewsService().listUnreadReviewCursors();

    expect(rpc).toHaveBeenCalledWith("get_unread_review_cursors", {
      p_limit: 200,
      p_before_created_at: null,
      p_before_id: null,
    });
    expect(unread).toEqual([
      { id: "review-2", createdAt: "2026-12-03T10:00:00.000Z" },
    ]);

    rpc.mockResolvedValueOnce({ data: null, error: null });
    await new ReviewsService().markReviewFeedSeen({
      id: "review-2",
      createdAt: "2026-12-03T10:00:00.000Z",
    });
    expect(rpc).toHaveBeenCalledWith("mark_review_feed_seen", {
      p_seen_at: "2026-12-03T10:00:00.000Z",
      p_seen_id: "review-2",
    });
  });

  it("trata lista nula de não lidas como vazia e encaminha o limite", async () => {
    rpc.mockResolvedValue({ data: null, error: null });

    const unread = await new ReviewsService().listUnreadReviewCursors(5);

    expect(rpc).toHaveBeenCalledWith("get_unread_review_cursors", {
      p_limit: 5,
      p_before_created_at: null,
      p_before_id: null,
    });
    expect(unread).toEqual([]);
  });

  it("pede a página seguinte de não lidas pelo cursor anterior", async () => {
    rpc.mockResolvedValue({ data: [], error: null });

    await new ReviewsService().listUnreadReviewCursors(200, {
      id: "review-2",
      createdAt: "2026-12-03T10:00:00.000Z",
    });

    expect(rpc).toHaveBeenCalledWith("get_unread_review_cursors", {
      p_limit: 200,
      p_before_created_at: "2026-12-03T10:00:00.000Z",
      p_before_id: "review-2",
    });
  });

  it("propaga erro das RPCs de não lidas e de marcar o feed", async () => {
    rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "unread failed" },
    });

    await expect(new ReviewsService().listUnreadReviewCursors()).rejects.toThrow(
      "unread failed",
    );

    rpc.mockResolvedValueOnce({
      data: null,
      error: { message: "mark failed" },
    });

    await expect(
      new ReviewsService().markReviewFeedSeen({
        id: "review-2",
        createdAt: "2026-12-03T10:00:00.000Z",
      }),
    ).rejects.toThrow("mark failed");
  });

  it("exige sessão para carregar a resenha salva", async () => {
    getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(new ReviewsService().getMineByBookId("book-1")).rejects.toThrow(
      "Sessão obrigatória para carregar a resenha.",
    );
    expect(from).not.toHaveBeenCalled();
  });

  it("carrega a resenha, a avaliação e o status do livro", async () => {
    from.mockImplementation((table: string) => {
      if (table === "book_reviews") {
        return mineRowQuery({
          data: {
            id: "review-1",
            stars: 4,
            content: "Texto salvo",
            reading_status: "finished",
          },
          error: null,
        });
      }
      if (table === "book_reading_ratings") {
        return mineRowQuery({ data: { stars: 4 }, error: null });
      }
      if (table === "books") {
        return mineRowQuery({ data: { status: "finished" }, error: null });
      }
      throw new Error(`unexpected ${table}`);
    });

    await expect(new ReviewsService().getMineByBookId("book-1")).resolves.toEqual({
      review: {
        id: "review-1",
        stars: 4,
        content: "Texto salvo",
        readingStatus: "finished",
      },
      ratingStars: 4,
      bookStatus: "finished",
    });
  });

  it("falha a carga quando a resenha, a avaliação ou o livro não podem ser lidos", async () => {
    from.mockImplementation((table: string) => {
      if (table === "book_reviews") {
        return mineRowQuery({
          data: null,
          error: { message: "review failed" },
        });
      }
      if (table === "book_reading_ratings") {
        return mineRowQuery({ data: { stars: 5 }, error: null });
      }
      if (table === "books") {
        return mineRowQuery({ data: { status: "finished" }, error: null });
      }
      throw new Error(`unexpected ${table}`);
    });

    await expect(new ReviewsService().getMineByBookId("book-1")).rejects.toThrow(
      "review failed",
    );

    from.mockImplementation((table: string) => {
      if (table === "book_reviews") {
        return mineRowQuery({ data: null, error: null });
      }
      if (table === "book_reading_ratings") {
        return mineRowQuery({
          data: null,
          error: { message: "rating failed" },
        });
      }
      if (table === "books") {
        return mineRowQuery({ data: { status: "finished" }, error: null });
      }
      throw new Error(`unexpected ${table}`);
    });

    await expect(new ReviewsService().getMineByBookId("book-1")).rejects.toThrow(
      "rating failed",
    );

    from.mockImplementation((table: string) => {
      if (table === "book_reviews") {
        return mineRowQuery({ data: null, error: null });
      }
      if (table === "book_reading_ratings") {
        return mineRowQuery({ data: null, error: null });
      }
      if (table === "books") {
        return mineRowQuery({
          data: null,
          error: { message: "book failed" },
        });
      }
      throw new Error(`unexpected ${table}`);
    });

    await expect(new ReviewsService().getMineByBookId("book-1")).rejects.toThrow(
      "book failed",
    );
  });
});
