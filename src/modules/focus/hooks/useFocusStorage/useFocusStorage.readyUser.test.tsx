import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { FocusActiveSession } from "../../types/focus.types";
import { loadFocusActive, saveFocusActive } from "../../utils/focusStorage";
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

describe("useFocusStorage ready user", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("só entrega a sessão depois de ler o leitor atual", async () => {
    saveFocusActive("user-1", active);

    const { result } = renderHook(() => useFocusStorage("user-1"));

    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.active).toEqual(active);
  });

  it("depois da troca de conta, o snapshot pronto é o do leitor novo", async () => {
    saveFocusActive("user-1", active);
    saveFocusActive("user-2", {
      ...active,
      selectedBookId: "book-2",
      muted: false,
    });

    const { result, rerender } = renderHook(
      ({ userId }: { userId: string | undefined }) => useFocusStorage(userId),
      { initialProps: { userId: "user-1" } },
    );

    await waitFor(() => expect(result.current.active?.selectedBookId).toBe("book-1"));

    rerender({ userId: "user-2" });

    await waitFor(() => {
      expect(result.current.isReady).toBe(true);
      expect(result.current.active?.selectedBookId).toBe("book-2");
    });

    expect(result.current.active?.muted).toBe(false);
    expect(loadFocusActive("user-1")?.selectedBookId).toBe("book-1");
  });

  it("ao sair da conta, esvazia o snapshot sem apagar o leitor anterior", async () => {
    saveFocusActive("user-1", active);

    const { result, rerender } = renderHook(
      ({ userId }: { userId: string | undefined }) => useFocusStorage(userId),
      { initialProps: { userId: "user-1" as string | undefined } },
    );

    await waitFor(() => expect(result.current.active?.selectedBookId).toBe("book-1"));

    rerender({ userId: undefined });

    await waitFor(() => expect(result.current.isReady).toBe(true));

    expect(result.current.active).toBeNull();
    expect(result.current.sessions).toEqual([]);
    expect(result.current.pages).toEqual({});
    expect(loadFocusActive("user-1")).toEqual(active);
  });
});
