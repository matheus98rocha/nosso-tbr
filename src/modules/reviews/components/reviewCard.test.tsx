import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { ReviewFeedItem } from "../types";
import ReviewCard from "./reviewCard";

vi.mock("../hooks", () => ({
  useDeleteReview: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock("./reviewActionBar", () => ({
  default: () => null,
}));

vi.mock("./reviewCommentsSheet", () => ({
  default: () => null,
}));

function review(stars: number | null): ReviewFeedItem {
  return {
    id: "review-1",
    userId: "user-1",
    authorDisplayName: "Ana",
    authorAvatarSeed: null,
    bookId: "book-1",
    bookTitle: "O Hobbit",
    bookImageUrl: null,
    bookAuthors: "Tolkien",
    bookIsSolo: false,
    stars,
    content: "Uma viagem redonda.",
    readingStatus: "finished",
    createdAt: "2026-11-18T00:00:00.000Z",
    updatedAt: "2026-11-18T00:00:00.000Z",
    edited: false,
    likeCount: 0,
    dislikeCount: 0,
    commentCount: 0,
    userReaction: null,
    isOwn: false,
  };
}

function renderCard(stars: number | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ReviewCard review={review(stars)} onReact={vi.fn()} />
    </QueryClientProvider>,
  );
}

describe("ReviewCard", () => {
  it("mostra as estrelas quando a resenha tem nota", () => {
    renderCard(4);
    expect(screen.getByLabelText("4 de 5 estrelas")).toBeInTheDocument();
  });

  it("não mostra estrelas quando a resenha foi publicada sem nota", () => {
    renderCard(null);
    expect(screen.queryByLabelText(/de 5 estrelas/)).not.toBeInTheDocument();
    expect(screen.getByText("Uma viagem redonda.")).toBeInTheDocument();
  });
});
