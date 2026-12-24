import { describe, expect, it } from "vitest";

import {
  collectUnreadReviewCursorPages,
  haveLoadedAllUnreadReviews,
  isReviewCursorNewer,
  listUnreadReviewCursors,
  newestReviewCursor,
} from "./reviewUnreadCursor";

const older = { id: "a", createdAt: "2026-12-01T10:00:00.000Z" };
const newer = { id: "b", createdAt: "2026-12-02T10:00:00.000Z" };
const sameTimeLaterId = { id: "c", createdAt: "2026-12-02T10:00:00.000Z" };

describe("reviewUnreadCursor", () => {
  it("trata qualquer resenha como nova quando ainda não há última visita", () => {
    expect(isReviewCursorNewer(older, null)).toBe(true);
  });

  it("compara createdAt e, no empate, o id", () => {
    expect(isReviewCursorNewer(newer, older)).toBe(true);
    expect(isReviewCursorNewer(older, newer)).toBe(false);
    expect(isReviewCursorNewer(sameTimeLaterId, newer)).toBe(true);
    expect(isReviewCursorNewer(newer, sameTimeLaterId)).toBe(false);
    expect(isReviewCursorNewer(newer, newer)).toBe(false);
  });

  it("lista só as resenhas posteriores à última visita", () => {
    expect(listUnreadReviewCursors([newer, older], older)).toEqual([newer]);
  });

  it("só considera a novidade lida quando todos os ids já apareceram no feed", () => {
    expect(haveLoadedAllUnreadReviews([newer, older], ["b"])).toBe(false);
    expect(haveLoadedAllUnreadReviews([newer, older], ["a", "b"])).toBe(true);
    expect(haveLoadedAllUnreadReviews([newer, older], ["a", "b", "extra"])).toBe(
      true,
    );
    expect(haveLoadedAllUnreadReviews([], [])).toBe(true);
    expect(haveLoadedAllUnreadReviews([newer], [])).toBe(false);
  });

  it("devolve a resenha mais recente da lista", () => {
    expect(newestReviewCursor([newer, older])).toEqual(newer);
    expect(newestReviewCursor([])).toBeNull();
  });

  it("junta as páginas de não lidas até a página curta", async () => {
    const loadPage = async (before: typeof newer | null) => {
      if (!before) return [newer, older];
      return [];
    };

    await expect(collectUnreadReviewCursorPages(loadPage, 2, 3)).resolves.toEqual({
      cursors: [newer, older],
      complete: true,
    });
  });

  it("marca o snapshot como incompleto quando o teto de páginas acaba numa página cheia", async () => {
    const loadPage = async () => [newer, older];

    await expect(collectUnreadReviewCursorPages(loadPage, 2, 2)).resolves.toEqual({
      cursors: [newer, older, newer, older],
      complete: false,
    });
  });
});
