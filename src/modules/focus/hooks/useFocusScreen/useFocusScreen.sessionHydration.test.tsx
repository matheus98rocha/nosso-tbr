import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetAll, mockEdit } = vi.hoisted(() => ({
  mockGetAll: vi.fn(),
  mockEdit: vi.fn(),
}));

vi.mock("@/services/books/books.service", () => ({
  BookService: class {
    getAll = mockGetAll;
  },
}));

vi.mock("@/modules/bookUpsert/services/bookUpsert.service", () => ({
  BookUpsertService: class {
    edit = mockEdit;
  },
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import { UserProvider } from "@/providers/UserProvider";
import { useUserStore } from "@/stores/userStore";
import type { User } from "@/types/user.types";

import { useFocusScreen } from "./useFocusScreen";

const reader = {
  instance_id: "instance",
  id: "user-1",
  aud: "authenticated",
  role: "authenticated",
  email: "user-1@example.com",
  encrypted_password: "",
  email_confirmed_at: null,
  invited_at: null,
  confirmation_token: "",
  confirmation_sent_at: null,
  recovery_token: "",
  recovery_sent_at: null,
  email_change_token_new: "",
  email_change: "",
  email_change_sent_at: null,
  last_sign_in_at: null,
  raw_app_meta_data: { provider: "email", providers: ["email"] },
  raw_user_meta_data: { email_verified: true },
  is_super_admin: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  phone: null,
  phone_confirmed_at: null,
  phone_change: "",
  phone_change_token: "",
  phone_change_sent_at: null,
  confirmed_at: null,
  email_change_token_current: "",
  email_change_confirm_status: 0,
  banned_until: null,
  reauthentication_token: "",
  reauthentication_sent_at: null,
  is_sso_user: false,
  deleted_at: null,
  is_anonymous: false,
  providers: ["email"],
} as User;

const book = {
  id: "book-1",
  title: "O nome do vento",
  author: "Patrick Rothfuss",
  authorIds: ["author-1"],
  image_url: "https://example.com/capa.jpg",
  pages: 200,
  status: "reading",
  readerIds: ["user-1"],
  authorId: "author-1",
  chosen_by: "user-1",
  user_id: "user-1",
  start_date: "2026-01-01",
  planned_start_date: null,
  end_date: null,
  gender: "Fantasia",
  is_reread: false,
};

const persistedActive = {
  mode: "timer",
  status: "paused",
  startedAt: null,
  endsAt: null,
  accumulatedSeconds: 42,
  durationSeconds: 1500,
  selectedBookId: "book-1",
  goalPages: 10,
  targetPage: null,
  muted: true,
  updatedAt: "2026-01-01T12:01:00.000Z",
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return (
    <QueryClientProvider client={client}>
      <UserProvider initialUser={reader} initialTier="common_user">
        {children}
      </UserProvider>
    </QueryClientProvider>
  );
}

describe("useFocusScreen session hydration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useUserStore.setState({
      user: null,
      tier: null,
      welcomeTutorialSeenAt: null,
      sessionReady: false,
    });
    mockGetAll.mockResolvedValue({ data: [book], total: 1 });
    mockEdit.mockResolvedValue(undefined);
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify(persistedActive),
    );
  });

  it("restaura a sessão persistida depois que o login entra no store", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(useUserStore.getState().user?.id).toBe("user-1");
    });

    await waitFor(() => {
      expect(result.current.book?.id).toBe("book-1");
    });

    expect(result.current.goalPages).toBe(10);
    expect(result.current.muted).toBe(true);
    expect(result.current.status).toBe("paused");

    const stored = JSON.parse(
      window.localStorage.getItem("nosso-tbr:focus:active:user-1") ?? "null",
    ) as typeof persistedActive | null;

    expect(stored).toMatchObject({
      status: "paused",
      selectedBookId: "book-1",
      goalPages: 10,
      accumulatedSeconds: 42,
      muted: true,
    });
  });
});
