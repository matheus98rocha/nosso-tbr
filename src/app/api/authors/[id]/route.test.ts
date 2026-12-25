import { describe, expect, it, vi } from "vitest";

type Client = {
  auth: { getUser: ReturnType<typeof vi.fn> };
  from: ReturnType<typeof vi.fn>;
  rpc?: ReturnType<typeof vi.fn>;
};

function authLogged(userId: string): Client["auth"] {
  return {
    getUser: vi.fn().mockResolvedValue({
      data: { user: { id: userId } },
      error: null,
    }),
  };
}

function usersTier(tier: "admin" | "common_user") {
  return {
    select: vi.fn(() => ({
      eq: vi.fn(() => ({
        maybeSingle: vi.fn().mockResolvedValue({
          data: { tier },
          error: null,
        }),
      })),
    })),
  };
}

async function loadRoute(client: Client) {
  vi.resetModules();
  vi.doMock("@/lib/supabase/server", () => ({
    createClient: vi.fn().mockResolvedValue(client),
  }));
  return import("./route");
}

describe("/api/authors/[id]", () => {
  describe("RN47 — PATCH", () => {
    it("retorna 401 sem sessão", async () => {
      const client: Client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: null,
          }),
        },
        from: vi.fn(),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "X" }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(401);
    });

    it("retorna 403 para common_user", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("common_user");
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "X" }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(403);
    });

    it("atualiza authors.eq(id) quando admin", async () => {
      const eq = vi.fn().mockResolvedValue({ error: null });
      const update = vi.fn(() => ({ eq }));
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          if (table === "authors") return { update };
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "Novo" }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toEqual({ ok: true });
      expect(update).toHaveBeenCalledWith({ name: "Novo" });
      expect(eq).toHaveBeenCalledWith("id", "auth-1");
    });

    it("grava o nome sem espaços nas pontas", async () => {
      const eq = vi.fn().mockResolvedValue({ error: null });
      const update = vi.fn(() => ({ eq }));
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          if (table === "authors") return { update };
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "  Novo  " }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(200);
      expect(update).toHaveBeenCalledWith({ name: "Novo" });
    });

    it("preserva acentos ao remover espaços nas pontas", async () => {
      const eq = vi.fn().mockResolvedValue({ error: null });
      const update = vi.fn(() => ({ eq }));
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          if (table === "authors") return { update };
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "  José Saramago  " }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(200);
      expect(update).toHaveBeenCalledWith({ name: "José Saramago" });
    });

    it("retorna 400 quando o nome só tem espaços", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "   " }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(400);
      expect(client.from).not.toHaveBeenCalledWith("authors");
    });

    it("retorna 409 quando o nome já pertence a outro autor", async () => {
      const eq = vi.fn().mockResolvedValue({
        error: { code: "23505", message: "duplicate key value" },
      });
      const update = vi.fn(() => ({ eq }));
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          if (table === "authors") return { update };
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "Colleen Hoover" }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(409);
      await expect(res.json()).resolves.toEqual({
        error: "Já existe um autor com esse nome.",
      });
    });

    it("retorna 500 quando a falha não é nome duplicado", async () => {
      const eq = vi.fn().mockResolvedValue({
        error: { code: "42501", message: "permission denied" },
      });
      const update = vi.fn(() => ({ eq }));
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          if (table === "authors") return { update };
          throw new Error(`unexpected ${table}`);
        }),
      };
      const route = await loadRoute(client);
      const res = await route.PATCH(
        new Request("http://localhost", {
          method: "PATCH",
          body: JSON.stringify({ name: "Novo" }),
        }),
        { params: Promise.resolve({ id: "auth-1" }) },
      );
      expect(res.status).toBe(500);
      await expect(res.json()).resolves.toEqual({
        error: "permission denied",
      });
    });
  });

  describe("RN47 — DELETE bloqueado se referenciado", () => {
    it("retorna 401 sem sessão e não chama a exclusão", async () => {
      const client: Client = {
        auth: {
          getUser: vi.fn().mockResolvedValue({
            data: { user: null },
            error: null,
          }),
        },
        from: vi.fn(),
        rpc: vi.fn(),
      };
      const route = await loadRoute(client);
      const res = await route.DELETE(new Request("http://localhost"), {
        params: Promise.resolve({ id: "auth-1" }),
      });
      expect(res.status).toBe(401);
      expect(client.rpc).not.toHaveBeenCalled();
      expect(client.from).not.toHaveBeenCalled();
    });

    it("retorna 403 para common_user", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("common_user");
          throw new Error(`unexpected ${table}`);
        }),
        rpc: vi.fn(),
      };
      const route = await loadRoute(client);
      const res = await route.DELETE(new Request("http://localhost"), {
        params: Promise.resolve({ id: "auth-1" }),
      });
      expect(res.status).toBe(403);
      expect(client.from).toHaveBeenCalledWith("users");
      expect(client.rpc).not.toHaveBeenCalled();
    });

    it("retorna 403 quando o autor ainda está referenciado", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          throw new Error(`unexpected ${table}`);
        }),
        rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
      };
      const route = await loadRoute(client);
      const res = await route.DELETE(new Request("http://localhost"), {
        params: Promise.resolve({ id: "auth-1" }),
      });
      expect(res.status).toBe(403);
      await expect(res.json()).resolves.toEqual({
        error: "Autor ainda referenciado por livros.",
      });
      expect(client.rpc).toHaveBeenCalledWith("delete_unused_author", {
        p_author_id: "auth-1",
      });
      expect(client.from).not.toHaveBeenCalledWith("authors");
    });

    it("remove autor quando não há books nem book_authors", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          throw new Error(table);
        }),
        rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      };

      const route = await loadRoute(client);
      const res = await route.DELETE(new Request("http://localhost"), {
        params: Promise.resolve({ id: "auth-9" }),
      });
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toEqual({ ok: true });
      expect(client.rpc).toHaveBeenCalledWith("delete_unused_author", {
        p_author_id: "auth-9",
      });
    });

    it("retorna 403 quando a exclusão devolve nulo", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          throw new Error(`unexpected ${table}`);
        }),
        rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
      };
      const route = await loadRoute(client);
      const res = await route.DELETE(new Request("http://localhost"), {
        params: Promise.resolve({ id: "auth-1" }),
      });
      expect(res.status).toBe(403);
      await expect(res.json()).resolves.toEqual({
        error: "Autor ainda referenciado por livros.",
      });
    });

    it("retorna 500 quando a exclusão falha e não trata como sucesso", async () => {
      const client: Client = {
        auth: authLogged("u1"),
        from: vi.fn((table: string) => {
          if (table === "users") return usersTier("admin");
          throw new Error(`unexpected ${table}`);
        }),
        rpc: vi.fn().mockResolvedValue({
          data: true,
          error: { message: "delete failed" },
        }),
      };
      const route = await loadRoute(client);
      const res = await route.DELETE(new Request("http://localhost"), {
        params: Promise.resolve({ id: "auth-1" }),
      });
      expect(res.status).toBe(500);
      await expect(res.json()).resolves.toEqual({ error: "delete failed" });
      expect(client.from).not.toHaveBeenCalledWith("authors");
      expect(client.from).not.toHaveBeenCalledWith("books");
      expect(client.from).not.toHaveBeenCalledWith("book_authors");
    });
  });
});
