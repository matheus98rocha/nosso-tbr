import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { useUserStore } from "@/stores/userStore";
import { nextNavigationTestState } from "@/test/nextNavigationTestState";

import { useRefreshSessionAfterLogout } from "./useRefreshSessionAfterLogout";

describe("useRefreshSessionAfterLogout", () => {
  beforeEach(() => {
    useUserStore.setState({
      user: null,
      tier: null,
      welcomeTutorialSeenAt: null,
      loading: false,
      error: null,
      isLoggingOut: false,
      sessionReady: false,
    });
  });

  it("pede refresh quando a sessão já foi aplicada e sessionReady ficou falso", () => {
    renderHook(() => useRefreshSessionAfterLogout(true));

    expect(nextNavigationTestState.router.refresh).toHaveBeenCalledTimes(1);
  });

  it("não pede refresh enquanto o provider ainda não aplicou a sessão", () => {
    renderHook(() => useRefreshSessionAfterLogout(false));

    expect(nextNavigationTestState.router.refresh).not.toHaveBeenCalled();
  });

  it("não pede refresh enquanto a sessão aplicada continua pronta", () => {
    useUserStore.setState({ sessionReady: true });

    renderHook(() => useRefreshSessionAfterLogout(true));

    expect(nextNavigationTestState.router.refresh).not.toHaveBeenCalled();
  });

  it("não pede refresh quando a sessão está pronta e o provider ainda não sincronizou", () => {
    useUserStore.setState({ sessionReady: true });

    renderHook(() => useRefreshSessionAfterLogout(false));

    expect(nextNavigationTestState.router.refresh).not.toHaveBeenCalled();
  });

  it("pede refresh só depois que o logout zera sessionReady com a sessão em sincronia", () => {
    useUserStore.setState({ sessionReady: true });
    const { rerender } = renderHook(
      ({ sessionInSync }) => useRefreshSessionAfterLogout(sessionInSync),
      { initialProps: { sessionInSync: true } },
    );

    expect(nextNavigationTestState.router.refresh).not.toHaveBeenCalled();

    act(() => {
      useUserStore.setState({ sessionReady: false });
    });
    rerender({ sessionInSync: true });

    expect(nextNavigationTestState.router.refresh).toHaveBeenCalledTimes(1);
  });

  it("não pede refresh de novo quando o servidor devolve a sessão de visitante", () => {
    const { rerender } = renderHook(
      ({ sessionInSync }) => useRefreshSessionAfterLogout(sessionInSync),
      { initialProps: { sessionInSync: true } },
    );

    expect(nextNavigationTestState.router.refresh).toHaveBeenCalledTimes(1);

    rerender({ sessionInSync: false });
    act(() => {
      useUserStore.getState().setSession(null, null);
    });
    rerender({ sessionInSync: true });

    expect(nextNavigationTestState.router.refresh).toHaveBeenCalledTimes(1);
  });

  it("pede refresh quando o provider aplica a sessão e sessionReady ainda está falso", () => {
    const { rerender } = renderHook(
      ({ sessionInSync }) => useRefreshSessionAfterLogout(sessionInSync),
      { initialProps: { sessionInSync: false } },
    );

    expect(nextNavigationTestState.router.refresh).not.toHaveBeenCalled();

    rerender({ sessionInSync: true });

    expect(nextNavigationTestState.router.refresh).toHaveBeenCalledTimes(1);
  });
});
