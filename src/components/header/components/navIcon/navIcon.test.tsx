import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUseUnreadReviewsNotice } = vi.hoisted(() => ({
  mockUseUnreadReviewsNotice: vi.fn(() => ({ hasUnread: true })),
}));

vi.mock("@/modules/reviews/hooks/useUnreadReviewsNotice", () => ({
  useUnreadReviewsNotice: mockUseUnreadReviewsNotice,
}));

import NavIcon from "./navIcon";

describe("NavIcon", () => {
  beforeEach(() => {
    mockUseUnreadReviewsNotice.mockClear();
    mockUseUnreadReviewsNotice.mockReturnValue({ hasUnread: true });
  });

  it("usa o ícone de Resenhas com aviso de novidade", () => {
    render(<NavIcon label="Resenhas" />);

    expect(screen.getByLabelText("Novas resenhas")).toBeInTheDocument();
    expect(document.querySelector("svg.lucide-message-square-quote")).not.toBeNull();
  });

  it("não mostra o aviso de resenhas em outro destino", () => {
    render(<NavIcon label="Início" />);

    expect(screen.queryByLabelText("Novas resenhas")).not.toBeInTheDocument();
    expect(document.querySelector("svg.lucide-house")).not.toBeNull();
    expect(mockUseUnreadReviewsNotice).not.toHaveBeenCalled();
  });
});
