import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261223120000_review_feed_reads.sql",
);

describe("review feed reads migration contract", () => {
  it("guarda a última leitura do feed por leitor com RLS próprio", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain("CREATE TABLE public.user_review_feed_reads");
    expect(sql).toContain("user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE");
    expect(sql).toContain("user_review_feed_reads_select_own");
    expect(sql).toContain("user_review_feed_reads_insert_own");
    expect(sql).toContain("user_review_feed_reads_update_own");
    expect(sql).toContain("USING (user_id = auth.uid())");
  });

  it("expõe RPCs para listar novidade e marcar o feed como lido", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.get_unread_review_cursors");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.has_unread_reviews");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.mark_review_feed_seen");
    expect(sql).toContain("GRANT EXECUTE ON FUNCTION public.mark_review_feed_seen() TO authenticated");
    expect(sql).toContain("r.user_id <> auth.uid()");
  });
});
