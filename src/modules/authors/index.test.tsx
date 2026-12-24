import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AuthorsScreen from "./index";

const { getAuthors } = vi.hoisted(() => ({
  getAuthors: vi.fn(),
}));

vi.mock("./services/authors.service", async () => {
  const actual = await vi.importActual<
    typeof import("./services/authors.service")
  >("./services/authors.service");

  return {
    ...actual,
    AuthorsService: class AuthorsService {
      getAuthors = getAuthors;
      deleteAuthor = vi.fn();
    },
  };
});

vi.mock("./components/authorUpsert", () => ({
  default: () => null,
}));

vi.mock("@/components/confirmDialog", () => ({
  ConfirmDialog: () => null,
}));

function stubMatchMedia() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("(min-width: 640px)"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function renderScreen() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  render(
    <QueryClientProvider client={client}>
      <AuthorsScreen />
    </QueryClientProvider>,
  );
}

describe("AuthorsScreen", () => {
  beforeEach(() => {
    stubMatchMedia();
    vi.spyOn(document, "getElementById").mockReturnValue(null);
    getAuthors.mockReset();
    getAuthors.mockImplementation(
      async ({ page }: { page: number }) => ({
        data: [
          {
            id: page === 0 ? "a1" : "a2",
            name: page === 0 ? "Ana" : "Zélia",
            createdAt: "2020-01-01",
            totalBooks: page + 1,
          },
        ],
        total: 20,
      }),
    );
  });

  it("pede a lista ao servidor por data de criação crescente", async () => {
    renderScreen();

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith({
        withCountBooks: true,
        page: 0,
        pageSize: 10,
        searchName: "",
        sortBy: "createdAt",
        sortAscending: true,
      });
    });
    expect(await screen.findByText("Ana")).toBeInTheDocument();
  });

  it("volta para a primeira página e pede a nova ordem ao servidor", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    await user.click(screen.getByLabelText("Go to page 2"));

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          sortBy: "createdAt",
          sortAscending: true,
        }),
      );
    });
    expect(await screen.findByText("Zélia")).toBeInTheDocument();

    await user.click(screen.getByRole("columnheader", { name: "Autor" }));

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith({
        withCountBooks: true,
        page: 0,
        pageSize: 10,
        searchName: "",
        sortBy: "name",
        sortAscending: true,
      });
    });
    expect(await screen.findByText("Ana")).toBeInTheDocument();
  });

  it("mantém a ordenação atual ao mudar de página", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    await user.click(screen.getByRole("columnheader", { name: "Autor" }));

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 0,
          sortBy: "name",
          sortAscending: true,
        }),
      );
    });

    await user.click(screen.getByRole("columnheader", { name: "Autor" }));

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 0,
          sortBy: "name",
          sortAscending: false,
        }),
      );
    });

    await user.click(screen.getByLabelText("Go to page 2"));

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith({
        withCountBooks: true,
        page: 1,
        pageSize: 10,
        searchName: "",
        sortBy: "name",
        sortAscending: false,
      });
    });
  });

  it("pede a ordenação por livros cadastrados ao servidor", async () => {
    const user = userEvent.setup();
    renderScreen();

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    await user.click(
      screen.getByRole("columnheader", { name: "Livros Cadastrados" }),
    );

    await waitFor(() => {
      expect(getAuthors).toHaveBeenCalledWith({
        withCountBooks: true,
        page: 0,
        pageSize: 10,
        searchName: "",
        sortBy: "totalBooks",
        sortAscending: false,
      });
    });
  });
});
