import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { nextNavigationTestState } from "@/test/nextNavigationTestState";

import AuthorsPage from "./page";

const authState = vi.hoisted(() => ({
  isLoggedIn: true,
  isAdmin: true,
}));

vi.mock("@/stores/hooks/useAuth", () => ({
  useIsLoggedIn: () => authState.isLoggedIn,
  useIsAdmin: () => authState.isAdmin,
}));

vi.mock("@/modules/authors", () => ({
  default: () => <div>Tela de autores</div>,
}));

describe("AuthorsPage", () => {
  beforeEach(() => {
    authState.isLoggedIn = true;
    authState.isAdmin = true;
  });

  it("mostra a gestão de autores só para administrador autenticado", () => {
    render(<AuthorsPage />);

    expect(screen.getByText("Tela de autores")).toBeInTheDocument();
    expect(nextNavigationTestState.router.replace).not.toHaveBeenCalled();
  });

  it("manda o visitante para o login e não monta a tela", async () => {
    authState.isLoggedIn = false;
    authState.isAdmin = false;

    render(<AuthorsPage />);

    expect(screen.queryByText("Tela de autores")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(nextNavigationTestState.router.replace).toHaveBeenCalledWith(
        "/auth",
      );
    });
    expect(nextNavigationTestState.router.replace).not.toHaveBeenCalledWith("/");
  });

  it("manda o leitor comum para a home e não monta a tela", async () => {
    authState.isLoggedIn = true;
    authState.isAdmin = false;

    render(<AuthorsPage />);

    expect(screen.queryByText("Tela de autores")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(nextNavigationTestState.router.replace).toHaveBeenCalledWith("/");
    });
    expect(nextNavigationTestState.router.replace).not.toHaveBeenCalledWith(
      "/auth",
    );
  });
});
