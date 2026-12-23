import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { FocusActiveSession, FocusSession } from "../../types/focus.types";
import { saveFocusActive, saveFocusPage } from "../../utils/focusStorage";
import { useFocusStorage } from "./useFocusStorage";

const active: FocusActiveSession = {
  mode: "timer",
  status: "paused",
  startedAt: "2026-01-01T12:00:00Z",
  endsAt: "2026-01-01T12:25:00Z",
  accumulatedSeconds: 42,
  durationSeconds: 1500,
  selectedBookId: "book-1",
  goalPages: 10,
  targetPage: 40,
  muted: true,
  updatedAt: "2026-01-01T12:01:00Z",
};

const session: FocusSession = {
  id: "session-1",
  startedAt: "2026-01-01T12:00:00Z",
  finishedAt: "2026-01-01T12:25:00Z",
  durationSeconds: 1500,
  mode: "timer",
  bookId: "book-1",
  goalPages: 10,
  pagesRead: 10,
  finishedPage: 20,
};

describe("useFocusStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("fica pronto e vazio quando não há leitor", async () => {
    saveFocusActive("user-1", active);

    const { result } = renderHook(() => useFocusStorage(undefined));

    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.active).toBeNull();
    expect(result.current.sessions).toEqual([]);
    expect(result.current.pages).toEqual({});

    act(() => {
      result.current.persistActive(active);
      result.current.savePage("book-1", 12);
      result.current.addSession(session);
    });

    expect(window.localStorage.getItem("nosso-tbr:focus:active:user-1")).toBe(
      JSON.stringify(active),
    );
    expect(window.localStorage.getItem("nosso-tbr:focus:pages:user-1")).toBeNull();
    expect(
      window.localStorage.getItem("nosso-tbr:focus:sessions:user-1"),
    ).toBeNull();
  });

  it("hidrata só os dados do leitor informado", async () => {
    saveFocusActive("user-1", active);
    saveFocusPage("user-1", "book-1", 30);
    saveFocusActive("user-2", { ...active, selectedBookId: "book-2" });

    const { result } = renderHook(() => useFocusStorage("user-1"));

    await waitFor(() => expect(result.current.active?.selectedBookId).toBe("book-1"));

    expect(result.current.pages).toEqual({ "book-1": 30 });
  });

  it("troca o snapshot ao mudar de conta", async () => {
    saveFocusActive("user-1", active);
    saveFocusActive("user-2", { ...active, selectedBookId: "book-2", muted: false });

    const { result, rerender } = renderHook(
      ({ userId }: { userId: string }) => useFocusStorage(userId),
      { initialProps: { userId: "user-1" } },
    );

    await waitFor(() => expect(result.current.active?.selectedBookId).toBe("book-1"));

    rerender({ userId: "user-2" });

    await waitFor(() => expect(result.current.active?.selectedBookId).toBe("book-2"));

    expect(result.current.active?.muted).toBe(false);
  });

  it("grava sessão, página e descarte no armazenamento do leitor", async () => {
    const { result } = renderHook(() => useFocusStorage("user-1"));

    await waitFor(() => expect(result.current.isReady).toBe(true));

    act(() => {
      result.current.persistActive(active);
      result.current.savePage("book-1", 18);
      result.current.addSession(session);
    });

    expect(result.current.active).toEqual(active);
    expect(result.current.pages).toEqual({ "book-1": 18 });
    expect(result.current.sessions).toEqual([session]);

    act(() => {
      result.current.discardActive();
    });

    expect(result.current.active).toBeNull();
    expect(window.localStorage.getItem("nosso-tbr:focus:active:user-1")).toBeNull();
  });
});
