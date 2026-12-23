import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const SESSION_USER_ID = "660e8400-e29b-41d4-a716-446655440002";
const OTHER_USER_ID = "770e8400-e29b-41d4-a716-446655440003";

type Client = {
  auth: { getUser: ReturnType<typeof vi.fn> };
};

async function loadRoute(client: Client) {
  vi.resetModules();
  vi.doMock("@/lib/supabase/server", () => ({
    createClient: vi.fn().mockResolvedValue(client),
  }));
  return import("./route");
}

function makeClient(userId: string | null): Client {
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: userId ? { id: userId } : null },
        error: null,
      }),
    },
  };
}

function recommendRequest(body: unknown) {
  return new NextRequest("http://localhost/api/ai/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/ai/recommend", () => {
  const originalFetch = globalThis.fetch;
  let prevUrl: string | undefined;

  beforeEach(() => {
    prevUrl = process.env.TBR_BOOK_PROVIDER_URL;
    process.env.TBR_BOOK_PROVIDER_URL = "http://provider.test";
    vi.resetModules();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (prevUrl === undefined) delete process.env.TBR_BOOK_PROVIDER_URL;
    else process.env.TBR_BOOK_PROVIDER_URL = prevUrl;
  });

  it("retorna 401 sem sessão e não chama o provedor", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    const { POST } = await loadRoute(makeClient(null));

    const response = await POST(
      recommendRequest({ user_id: OTHER_USER_ID, type: "surprise_me" }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retorna 400 quando type está ausente", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;
    const { POST } = await loadRoute(makeClient(SESSION_USER_ID));

    const response = await POST(recommendRequest({ user_id: SESSION_USER_ID }));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("encaminha o user_id da sessão e ignora o user_id do corpo", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({
        message: "ok",
        suggestions: [],
        type: "favorite_author",
      }),
    });
    globalThis.fetch = fetchMock;
    const { POST } = await loadRoute(makeClient(SESSION_USER_ID));

    const response = await POST(
      recommendRequest({
        user_id: OTHER_USER_ID,
        type: "favorite_author",
      }),
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://provider.test/ai/recommend",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          user_id: SESSION_USER_ID,
          type: "favorite_author",
        }),
      }),
    );
  });
});
