import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261225193000_authors_delete_hidden_book_refs.sql",
);

describe("authors delete hidden book refs migration", () => {
  it("checa vínculos de livros sem o filtro de RLS do admin", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain(
      "CREATE OR REPLACE FUNCTION public.author_has_book_references",
    );
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.delete_unused_author");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("RAISE EXCEPTION 'Forbidden'");
    expect(sql).toContain("book_authors_author_id_idx");
    expect(sql).toContain("DROP POLICY IF EXISTS authors_delete_admin");
    expect(sql).toContain("NOT public.author_has_book_references(authors.id)");
    expect(sql).toContain("u.tier = 'admin'::public.user_tier");
  });
});
