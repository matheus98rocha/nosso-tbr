import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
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

const otherReader = {
  ...reader,
  id: "user-2",
  email: "user-2@example.com",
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

const otherBook = {
  ...book,
  id: "book-2",
  title: "O temor do sábio",
  readerIds: ["user-2"],
  chosen_by: "user-2",
  user_id: "user-2",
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

const otherPersistedActive = {
  ...persistedActive,
  accumulatedSeconds: 90,
  selectedBookId: "book-2",
  goalPages: 7,
  muted: false,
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

function readActive(userId: string) {
  return JSON.parse(
    window.localStorage.getItem(`nosso-tbr:focus:active:${userId}`) ?? "null",
  ) as typeof persistedActive | null;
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
    mockGetAll.mockImplementation(
      async (args: { relationshipUserValues?: string[] }) => {
        if (args.relationshipUserValues?.[0] === "user-2") {
          return { data: [otherBook], total: 1 };
        }

        return { data: [book], total: 1 };
      },
    );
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
    expect(result.current.displaySeconds).toBe(1458);
    expect(readActive("user-1")).toMatchObject({
      status: "paused",
      selectedBookId: "book-1",
      goalPages: 10,
      accumulatedSeconds: 42,
      muted: true,
    });
  });

  it("não grava sessão quando o login chega sem foco persistido", async () => {
    window.localStorage.removeItem("nosso-tbr:focus:active:user-1");

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(useUserStore.getState().user?.id).toBe("user-1");
    });
    await waitFor(() => expect(result.current.books).toHaveLength(1));

    expect(result.current.status).toBe("idle");
    expect(result.current.book).toBeNull();
    expect(result.current.goalPages).toBeNull();
    expect(readActive("user-1")).toBeNull();
  });

  it("restaura o tempo restante de um timer em andamento depois do login", async () => {
    const now = Date.now();
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        ...persistedActive,
        status: "running",
        startedAt: new Date(now - 30_000).toISOString(),
        endsAt: new Date(now + 1_470_000).toISOString(),
        accumulatedSeconds: 0,
        muted: false,
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(result.current.status).toBe("running");
    });

    expect(result.current.displaySeconds).toBeGreaterThan(1460);
    expect(result.current.displaySeconds).toBeLessThanOrEqual(1470);
    expect(readActive("user-1")?.status).toBe("running");
  });

  it("reabre o resumo de uma sessão finalizada depois do login", async () => {
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-1",
      JSON.stringify({
        ...persistedActive,
        status: "finished",
        accumulatedSeconds: 1500,
        startedAt: "2026-01-01T12:00:00.000Z",
      }),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(result.current.summary?.book?.id).toBe("book-1");
    });

    expect(result.current.status).toBe("finished");
    expect(readActive("user-1")?.status).toBe("finished");
  });

  it("troca para a sessão do próximo leitor sem misturar o armazenamento", async () => {
    window.localStorage.setItem(
      "nosso-tbr:focus:active:user-2",
      JSON.stringify(otherPersistedActive),
    );

    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(result.current.book?.id).toBe("book-1");
    });

    act(() => {
      useUserStore.getState().setSession(otherReader, "common_user");
    });

    await waitFor(() => {
      expect(result.current.book?.id).toBe("book-2");
    });

    expect(result.current.goalPages).toBe(7);
    expect(result.current.muted).toBe(false);
    expect(result.current.status).toBe("paused");
    expect(result.current.displaySeconds).toBe(1410);
    expect(readActive("user-1")).toMatchObject({
      selectedBookId: "book-1",
      goalPages: 10,
      accumulatedSeconds: 42,
    });
    expect(readActive("user-2")).toMatchObject({
      selectedBookId: "book-2",
      goalPages: 7,
      accumulatedSeconds: 90,
    });
  });

  it("não herda a sessão anterior quando o próximo leitor não tem foco salvo", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(result.current.book?.id).toBe("book-1");
    });

    act(() => {
      useUserStore.getState().setSession(otherReader, "common_user");
    });

    await waitFor(() => {
      expect(result.current.books[0]?.id).toBe("book-2");
    });

    expect(result.current.book).toBeNull();
    expect(result.current.goalPages).toBeNull();
    expect(result.current.status).toBe("idle");
    expect(readActive("user-1")?.selectedBookId).toBe("book-1");
    expect(readActive("user-2")).toBeNull();
  });

  it("limpa a tela no logout e preserva a sessão persistida", async () => {
    const { result } = renderHook(() => useFocusScreen(), { wrapper });

    await waitFor(() => {
      expect(result.current.book?.id).toBe("book-1");
    });

    act(() => {
      useUserStore.setState({ user: null });
    });

    await waitFor(() => {
      expect(result.current.status).toBe("idle");
    });

    expect(result.current.book).toBeNull();
    expect(result.current.goalPages).toBeNull();
    expect(readActive("user-1")).toMatchObject({
      status: "paused",
      selectedBookId: "book-1",
      goalPages: 10,
      accumulatedSeconds: 42,
    });
  });
});
