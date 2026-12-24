import { describe, expect, it } from "vitest";

import { mapReviewFeedRow, mapReviewMine } from "./review.mapper";

const feedRow = {
  id: "review-1",
  user_id: "user-1",
  author_display_name: "Ana",
  author_avatar_seed: null,
  book_id: "book-1",
  book_title: "O Hobbit",
  book_image_url: null,
  book_authors: "Tolkien",
  book_is_solo: false,
  stars: null as number | null,
  content: "Uma viagem redonda.",
  reading_status: "finished",
  created_at: "2026-11-18T00:00:00.000Z",
  updated_at: "2026-11-18T00:00:00.000Z",
  like_count: 0,
  dislike_count: 0,
  comment_count: 0,
  user_reaction: null,
};

describe("review mapper", () => {
  it("mantém estrelas nulas no feed quando a resenha não tem nota", () => {
    expect(mapReviewFeedRow(feedRow, "user-2").stars).toBeNull();
    expect(mapReviewFeedRow({ ...feedRow, stars: 4 }, "user-2").stars).toBe(4);
  });

  it("mantém estrelas nulas na resenha do próprio leitor", () => {
    expect(
      mapReviewMine({
        id: "review-1",
        stars: null,
        content: "Uma viagem redonda.",
        reading_status: "abandoned",
      }).stars,
    ).toBeNull();
  });
});
