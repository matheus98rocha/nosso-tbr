import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const { mockUseUnreadReviewsNotice } = vi.hoisted(() => ({
  mockUseUnreadReviewsNotice: vi.fn(() => ({ hasUnread: false })),
}));

vi.mock("@/modules/reviews/hooks/useUnreadReviewsNotice", () => ({
  useUnreadReviewsNotice: mockUseUnreadReviewsNotice,
}));

import NavReviewsIcon from "./navReviewsIcon";

describe("NavReviewsIcon", () => {
  it("mostra o aviso quando há resenha nova", () => {
    mockUseUnreadReviewsNotice.mockReturnValue({ hasUnread: true });

    render(<NavReviewsIcon label="Resenhas" />);

    expect(screen.getByLabelText("Novas resenhas")).toBeInTheDocument();
  });

  it("esconde o aviso quando não há resenha nova", () => {
    mockUseUnreadReviewsNotice.mockReturnValue({ hasUnread: false });

    render(<NavReviewsIcon label="Resenhas" />);

    expect(screen.queryByLabelText("Novas resenhas")).not.toBeInTheDocument();
  });
});
