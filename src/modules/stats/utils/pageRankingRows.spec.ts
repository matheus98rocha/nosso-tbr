import { describe, expect, it } from "vitest";

import { pageRankingRows, rankingPageCount } from "./pageRankingRows";

const rows = ["a", "b", "c", "d", "e", "f", "g"];

describe("pageRankingRows", () => {
  it("mostra no máximo cinco itens", () => {
    expect(pageRankingRows(rows, 0)).toEqual(["a", "b", "c", "d", "e"]);
    expect(pageRankingRows(rows, 0)).toHaveLength(5);
  });

  it("avança de cinco em cinco", () => {
    expect(pageRankingRows(rows, 1)).toEqual(["f", "g"]);
  });

  it("trata página inválida como a primeira", () => {
    expect(pageRankingRows(rows, -2)).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("rankingPageCount", () => {
  it("calcula as páginas de cinco", () => {
    expect(rankingPageCount(0)).toBe(0);
    expect(rankingPageCount(5)).toBe(1);
    expect(rankingPageCount(6)).toBe(2);
  });
});
