import { describe, expect, it } from "vitest";

import { buildReviewTweetText, xWeightedLength } from "./buildReviewTweetText";
import { parseReviewTab, scopeFromTab } from "./parseReviewTab";
import { currentBookStatus, reviewStarsAvailable } from "./currentBookStatus";
import { filterReviewBooks } from "./filterReviewBooks";
import { canSubmitReview, reviewContentState } from "./reviewContent";
import { toggleReviewReaction } from "./reviewReaction";
import { reviewStatusLabel } from "./reviewStatusLabel";
import { sortReviewBooksByStatusPriority } from "./sortReviewBooksByStatusPriority";

describe("resenhas", () => {
  it("mapeia a aba da URL para o recorte do feed", () => {
    expect(parseReviewTab(null)).toBe("geral");
    expect(parseReviewTab("seguindo")).toBe("seguindo");
    expect(parseReviewTab("minhas")).toBe("minhas");
    expect(parseReviewTab("outra")).toBe("geral");
    expect(scopeFromTab("seguindo")).toBe("following");
    expect(scopeFromTab("minhas")).toBe("mine");
    expect(scopeFromTab("geral")).toBe("all");
  });

  it("mostra o status gravado na resenha", () => {
    expect(reviewStatusLabel("finished").label).toBe("Concluiu a leitura");
    expect(reviewStatusLabel("reading").label).toBe("Leu parcialmente (lendo)");
    expect(reviewStatusLabel("paused").label).toBe("Pausou a leitura");
    expect(reviewStatusLabel("abandoned").label).toBe("Abandonou a obra");
    expect(reviewStatusLabel("planned").label).toBe("Ainda não começou");
    expect(reviewStatusLabel("desconhecido").label).toBe("Ainda não começou");
  });

  it("conta os caracteres e publica com texto, com ou sem estrelas", () => {
    expect(reviewContentState("abc").counter).toBe("3/500");
    expect(reviewContentState("a".repeat(450)).tone).toBe("warn");
    expect(reviewContentState("a".repeat(500)).tone).toBe("limit");

    expect(
      canSubmitReview({
        mode: "finish",
        stars: 4,
        content: "   ",
        bookStatus: "finished",
      }).savesRatingOnly,
    ).toBe(true);
    expect(
      canSubmitReview({
        mode: "compose",
        stars: 4,
        content: "  Um livro  ",
        bookStatus: "finished",
      }).publishesReview,
    ).toBe(true);
    expect(
      canSubmitReview({
        mode: "compose",
        stars: null,
        content: "Um livro",
        bookStatus: "finished",
      }),
    ).toMatchObject({ publishesReview: true, starsAvailable: true, ok: true });
    expect(
      canSubmitReview({
        mode: "compose",
        stars: 4,
        content: "Um livro",
        bookStatus: "reading",
      }),
    ).toMatchObject({ publishesReview: false, starsAvailable: false, ok: false });
    expect(reviewStarsAvailable("finished")).toBe(true);
    expect(reviewStarsAvailable("abandoned")).toBe(true);
    expect(reviewStarsAvailable("paused")).toBe(false);
    expect(currentBookStatus("finished").label).toBe("Leitura finalizada");
    expect(currentBookStatus("reading").label).toBe("Lendo agora");
    expect(currentBookStatus("abandoned").label).toBe("Livro abandonado");
    expect(
      filterReviewBooks(
        [
          {
            id: "1",
            title: "1984",
            author: "George Orwell",
            imageUrl: null,
            status: "reading",
            isSolo: false,
            hasReview: false,
          },
          {
            id: "2",
            title: "O Hobbit",
            author: "Tolkien",
            imageUrl: null,
            status: "finished",
            isSolo: false,
            hasReview: true,
          },
        ],
        "hobbit",
      ).map((book) => book.id),
    ).toEqual(["2"]);
    expect(
      canSubmitReview({
        mode: "compose",
        stars: null,
        content: "Texto",
        bookStatus: "reading",
      }).ok,
    ).toBe(false);
    expect(
      canSubmitReview({
        mode: "compose",
        stars: 4,
        content: "   ",
        bookStatus: "reading",
      }),
    ).toMatchObject({
      publishesReview: false,
      savesRatingOnly: false,
      starsAvailable: false,
      ok: false,
    });
    expect(
      canSubmitReview({
        mode: "finish",
        stars: 5,
        content: "",
        bookStatus: "reading",
      }).ok,
    ).toBe(false);
    expect(
      canSubmitReview({
        mode: "finish",
        stars: 5,
        content: "Ainda no meio",
        bookStatus: "reading",
      }),
    ).toMatchObject({
      publishesReview: false,
      savesRatingOnly: false,
      ok: false,
    });
  });

  it("libera resenha e estrelas só em finalizado ou abandonado", () => {
    expect(reviewStarsAvailable("abandoned")).toBe(true);
    expect(
      canSubmitReview({
        mode: "compose",
        stars: null,
        content: "Texto",
        bookStatus: "abandoned",
      }),
    ).toMatchObject({
      publishesReview: true,
      savesRatingOnly: false,
      starsAvailable: true,
      ok: true,
    });

    const blocked = ["reading", "paused", "planned", "not_started"] as const;
    for (const status of blocked) {
      expect(reviewStarsAvailable(status)).toBe(false);
      expect(
        canSubmitReview({
          mode: "compose",
          stars: 5,
          content: "Texto",
          bookStatus: status,
        }),
      ).toMatchObject({
        publishesReview: false,
        savesRatingOnly: false,
        starsAvailable: false,
        ok: false,
      });
    }

    expect(reviewStarsAvailable("Finished")).toBe(false);
    expect(reviewStarsAvailable("")).toBe(false);
    expect(currentBookStatus("paused").label).toBe("Leitura pausada");
    expect(currentBookStatus("planned").label).toBe("Vou ler");
    expect(currentBookStatus("not_started").label).toBe("Vou ler");
    expect(currentBookStatus("Finished").label).toBe("Vou ler");
    expect(currentBookStatus("").label).toBe("Vou ler");

    expect(
      canSubmitReview({
        mode: "compose",
        stars: 4,
        content: "   ",
        bookStatus: "finished",
      }),
    ).toMatchObject({
      publishesReview: false,
      savesRatingOnly: false,
      starsAvailable: true,
      ok: false,
    });
    expect(
      canSubmitReview({
        mode: "finish",
        stars: 0,
        content: "",
        bookStatus: "finished",
      }).ok,
    ).toBe(false);
    expect(
      canSubmitReview({
        mode: "compose",
        stars: 6,
        content: "Texto",
        bookStatus: "finished",
      }).ok,
    ).toBe(false);

    const books = [
      {
        id: "1",
        title: "1984",
        author: "George Orwell",
        imageUrl: null,
        status: "reading" as const,
        isSolo: false,
        hasReview: false,
      },
      {
        id: "2",
        title: "Ação e Reação",
        author: null,
        imageUrl: null,
        status: "paused" as const,
        isSolo: true,
        hasReview: false,
      },
    ];

    expect(filterReviewBooks(books, "   ").map((book) => book.id)).toEqual(["1", "2"]);
    expect(filterReviewBooks(books, "  ORWELL ").map((book) => book.id)).toEqual(["1"]);
    expect(filterReviewBooks(books, "AÇÃO").map((book) => book.id)).toEqual(["2"]);
    expect(filterReviewBooks(books, "null")).toEqual([]);
  });

  it("prioriza finalizados, depois em andamento e mantém a ordem entre os demais", () => {
    const books = [
      {
        id: "planned",
        title: "Planejado",
        author: null,
        imageUrl: null,
        status: "planned" as const,
        isSolo: false,
        hasReview: false,
      },
      {
        id: "reading",
        title: "Lendo",
        author: null,
        imageUrl: null,
        status: "reading" as const,
        isSolo: false,
        hasReview: false,
      },
      {
        id: "paused",
        title: "Pausado",
        author: null,
        imageUrl: null,
        status: "paused" as const,
        isSolo: false,
        hasReview: false,
      },
      {
        id: "finished",
        title: "Finalizado",
        author: null,
        imageUrl: null,
        status: "finished" as const,
        isSolo: false,
        hasReview: false,
      },
      {
        id: "abandoned",
        title: "Abandonado",
        author: null,
        imageUrl: null,
        status: "abandoned" as const,
        isSolo: false,
        hasReview: false,
      },
    ];

    expect(sortReviewBooksByStatusPriority(books).map((book) => book.id)).toEqual([
      "finished",
      "reading",
      "planned",
      "paused",
      "abandoned",
    ]);
  });

  it("alterna curtida e não curtida sem contagem negativa", () => {
    expect(
      toggleReviewReaction(
        { userReaction: null, likeCount: 1, dislikeCount: 0 },
        "like",
      ),
    ).toEqual({ userReaction: "like", likeCount: 2, dislikeCount: 0 });

    expect(
      toggleReviewReaction(
        { userReaction: "like", likeCount: 2, dislikeCount: 0 },
        "like",
      ),
    ).toEqual({ userReaction: null, likeCount: 1, dislikeCount: 0 });

    expect(
      toggleReviewReaction(
        { userReaction: "like", likeCount: 2, dislikeCount: 0 },
        "dislike",
      ),
    ).toEqual({ userReaction: "dislike", likeCount: 1, dislikeCount: 1 });

    expect(
      toggleReviewReaction(
        { userReaction: "dislike", likeCount: 0, dislikeCount: 0 },
        "dislike",
      ).dislikeCount,
    ).toBe(0);
  });

  it("corta o texto do X em 280 e não inclui link", () => {
    const short = buildReviewTweetText({
      title: "O Hobbit",
      author: "Tolkien",
      content: "Uma viagem redonda.",
      readerName: "Ana",
    });
    expect(short).toBe("Resenha de “O Hobbit”, de Tolkien: Uma viagem redonda. — Ana");
    expect(short).not.toContain("http");

    const long = buildReviewTweetText({
      title: "O Hobbit",
      author: "Tolkien",
      content: "a".repeat(400),
      readerName: "Ana",
    });
    expect(xWeightedLength(long)).toBeLessThanOrEqual(280);
    expect(long.endsWith("— Ana")).toBe(true);
    expect(long).toContain("…");
  });
});
