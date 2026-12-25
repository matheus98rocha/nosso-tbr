import { describe, expect, it } from "vitest";

import { buildPersonalRanking } from "./buildPersonalRanking";

const rows = [
  { id: "curto", label: "Autor Curto", booksRead: 10, totalPages: 1000 },
  { id: "longo", label: "Autor Longo", booksRead: 2, totalPages: 2000 },
];

describe("buildPersonalRanking", () => {
  it("ordena por páginas quando o critério é páginas", () => {
    expect(buildPersonalRanking(rows, "pages").map((row) => row.id)).toEqual([
      "longo",
      "curto",
    ]);
  });

  it("ordena por livros quando o critério é livros", () => {
    expect(buildPersonalRanking(rows, "books").map((row) => row.id)).toEqual([
      "curto",
      "longo",
    ]);
  });
});
