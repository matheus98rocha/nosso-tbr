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

  it("desempata páginas iguais por livros e depois pelo nome", () => {
    const tied = [
      { id: "zeta", label: "Zélia", booksRead: 2, totalPages: 400 },
      { id: "alpha", label: "Ágata", booksRead: 2, totalPages: 400 },
      { id: "mais", label: "Mais livros", booksRead: 3, totalPages: 400 },
    ];

    expect(buildPersonalRanking(tied, "pages").map((row) => row.id)).toEqual([
      "mais",
      "alpha",
      "zeta",
    ]);
  });

  it("desempata livros iguais por páginas e depois pelo nome", () => {
    const tied = [
      { id: "zeta", label: "Zélia", booksRead: 4, totalPages: 200 },
      { id: "alpha", label: "Ágata", booksRead: 4, totalPages: 200 },
      { id: "mais", label: "Mais páginas", booksRead: 4, totalPages: 800 },
    ];

    expect(buildPersonalRanking(tied, "books").map((row) => row.id)).toEqual([
      "mais",
      "alpha",
      "zeta",
    ]);
  });
});
