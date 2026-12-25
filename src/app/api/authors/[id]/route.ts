import { NextResponse } from "next/server";

import { requireAdmin } from "@/app/api/_utils/requireAdmin";
import { createClient } from "@/lib/supabase/server";

import { authorNameBody, DUPLICATE_AUTHOR_MESSAGE } from "../authorName";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const auth = await requireAdmin(supabase);
  if (auth.errorResponse) return auth.errorResponse;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = authorNameBody.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { error } = await supabase
    .from("authors")
    .update({ name: parsed.data.name })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: DUPLICATE_AUTHOR_MESSAGE },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true as const });
}

export async function DELETE(_request: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const supabase = await createClient();
  const auth = await requireAdmin(supabase);
  if (auth.errorResponse) return auth.errorResponse;

  const { data: deleted, error: deleteErr } = await supabase.rpc(
    "delete_unused_author",
    { p_author_id: id },
  );

  if (deleteErr) {
    return NextResponse.json({ error: deleteErr.message }, { status: 500 });
  }

  if (!deleted) {
    return NextResponse.json(
      { error: "Autor ainda referenciado por livros." },
      { status: 403 },
    );
  }

  return NextResponse.json({ ok: true as const });
}
