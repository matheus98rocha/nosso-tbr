import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const initialMigrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261223120000_review_feed_reads.sql",
);
const cursorMigrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261223234500_review_feed_reads_mark_cursor.sql",
);

describe("review feed reads migration contract", () => {
  it("guarda a última leitura do feed por leitor com RLS próprio", async () => {
    const sql = await readFile(initialMigrationPath, "utf8");

    expect(sql).toContain("CREATE TABLE public.user_review_feed_reads");
    expect(sql).toContain("user_id uuid PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE");
    expect(sql).toContain("user_review_feed_reads_select_own");
    expect(sql).toContain("user_review_feed_reads_insert_own");
    expect(sql).toContain("user_review_feed_reads_update_own");
    expect(sql).toContain("USING (user_id = auth.uid())");
  });

  it("marca o feed só até o cursor que o leitor realmente viu", async () => {
    const sql = await readFile(cursorMigrationPath, "utf8");

    expect(sql).toContain("DROP FUNCTION IF EXISTS public.mark_review_feed_seen()");
    expect(sql).toContain("p_limit integer DEFAULT 200");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.mark_review_feed_seen");
    expect(sql).toContain("p_seen_at timestamptz");
    expect(sql).toContain("p_seen_id uuid");
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.mark_review_feed_seen(timestamptz, uuid) TO authenticated",
    );
  });
});
