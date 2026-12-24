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
const pagesMigrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261223235500_review_feed_reads_unread_pages.sql",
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

  it("restringe leitura e escrita ao próprio leitor e não abre para anon", async () => {
    const sql = await readFile(initialMigrationPath, "utf8");

    expect(sql).toContain("FORCE ROW LEVEL SECURITY");
    expect(sql).toContain("WITH CHECK (user_id = auth.uid())");
    expect(sql).toContain("GRANT SELECT, INSERT, UPDATE ON public.user_review_feed_reads TO authenticated");
    expect(sql).toContain("REVOKE ALL ON public.user_review_feed_reads FROM PUBLIC");
    expect(sql).not.toContain("TO anon");
  });

  it("lista não lidas com INVOKER, ignora a própria resenha e limita a página", async () => {
    const initialSql = await readFile(initialMigrationPath, "utf8");
    const pagesSql = await readFile(pagesMigrationPath, "utf8");
    const unread = functionSql(pagesSql, "get_unread_review_cursors");
    const seen = functionSql(initialSql, "has_unread_reviews");

    expect(pagesSql).toContain("DROP FUNCTION IF EXISTS public.get_unread_review_cursors(integer)");
    expect(unread).toContain("SECURITY INVOKER");
    expect(unread).not.toContain("SECURITY DEFINER");
    expect(unread).toContain("IF auth.uid() IS NULL THEN");
    expect(unread).toContain("LEAST(GREATEST(COALESCE(p_limit, 200), 1), 200)");
    expect(unread).toContain("p_before_created_at timestamptz DEFAULT NULL");
    expect(unread).toContain("p_before_id uuid DEFAULT NULL");
    expect(unread).toContain("r.created_at < p_before_created_at");
    expect(unread).toContain("r.user_id <> auth.uid()");
    expect(unread).toContain("r.created_at > s.seen_at");
    expect(unread).toContain("s.seen_id IS NULL OR r.id > s.seen_id");
    expect(unread).toContain("ORDER BY r.created_at DESC, r.id DESC");
    expect(seen).toContain("SECURITY INVOKER");
    expect(seen).not.toContain("SECURITY DEFINER");
    expect(pagesSql).toContain(
      "REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer, timestamptz, uuid) FROM PUBLIC",
    );
    expect(pagesSql).toContain(
      "REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer, timestamptz, uuid) FROM anon",
    );
    expect(pagesSql).toContain(
      "GRANT EXECUTE ON FUNCTION public.get_unread_review_cursors(integer, timestamptz, uuid) TO authenticated",
    );
  });

  it("só avança a marca de leitura e exige sessão para gravar", async () => {
    const sql = await readFile(cursorMigrationPath, "utf8");
    const mark = functionSql(sql, "mark_review_feed_seen");

    expect(mark).toContain("SECURITY INVOKER");
    expect(mark).not.toContain("SECURITY DEFINER");
    expect(mark).toContain("Sessão obrigatória para marcar resenhas como lidas.");
    expect(mark).toContain("r.user_id <> auth.uid()");
    expect(mark).toContain("public.user_review_feed_reads.seen_at < EXCLUDED.seen_at");
    expect(mark).toContain("public.user_review_feed_reads.seen_id < EXCLUDED.seen_id");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.mark_review_feed_seen(timestamptz, uuid) FROM PUBLIC",
    );
  });

  it("inicia contas existentes e novas em dia, sem badge retroativo", async () => {
    const sql = await readFile(initialMigrationPath, "utf8");
    const seed = functionSql(sql, "seed_user_review_feed_read");

    expect(sql).toContain("INSERT INTO public.user_review_feed_reads (user_id, seen_at)");
    expect(sql).toContain("FROM public.users AS u");
    expect(sql).toContain("AFTER INSERT ON public.users");
    expect(seed).toContain("SECURITY DEFINER");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.seed_user_review_feed_read() FROM PUBLIC",
    );
  });

  it("lê não lidas só de book_reviews, sem abrir escrita nem execução anônima", async () => {
    const initialSql = await readFile(initialMigrationPath, "utf8");
    const cursorSql = await readFile(cursorMigrationPath, "utf8");
    const pagesSql = await readFile(pagesMigrationPath, "utf8");
    const unread = functionSql(pagesSql, "get_unread_review_cursors");
    const mark = functionSql(cursorSql, "mark_review_feed_seen");

    expect(unread).toContain("FROM public.book_reviews AS r");
    expect(unread).not.toContain("SECURITY DEFINER");
    expect(mark).toContain("FROM public.book_reviews AS r");
    expect(initialSql).toContain(
      "REVOKE ALL ON FUNCTION public.has_unread_reviews() FROM PUBLIC",
    );
    expect(initialSql).toContain(
      "GRANT EXECUTE ON FUNCTION public.has_unread_reviews() TO authenticated",
    );
    expect(cursorSql).toContain(
      "GRANT EXECUTE ON FUNCTION public.mark_review_feed_seen(timestamptz, uuid) TO authenticated",
    );
    expect(initialSql).not.toContain(
      "GRANT DELETE ON public.user_review_feed_reads",
    );
    expect(initialSql).toContain("FOR UPDATE");
    expect(initialSql).toContain("USING (user_id = auth.uid())");
  });
});

function functionSql(sql: string, name: string) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  const next = sql.indexOf("CREATE OR REPLACE FUNCTION", start + 1);
  return sql.slice(start, next === -1 ? undefined : next);
}
