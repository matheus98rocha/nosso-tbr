import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261225190000_authors_admin_update_delete.sql",
);

describe("authors admin rls migration", () => {
  it("restringe update e delete de autores ao admin", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain("DROP POLICY IF EXISTS authors_update_authenticated");
    expect(sql).toContain("DROP POLICY IF EXISTS authors_delete_unused");
    expect(sql).toContain("CREATE POLICY authors_update_admin");
    expect(sql).toContain("CREATE POLICY authors_delete_admin");
    expect(sql).toContain("u.tier = 'admin'::public.user_tier");
    expect(sql).not.toContain("USING (true)");
    expect(sql).toContain("FROM public.books b");
    expect(sql).toContain("FROM public.book_authors ba");
  });
});
