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

  it("restringe leitura e escrita ao próprio leitor e não abre para anon", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain("FORCE ROW LEVEL SECURITY");
    expect(sql).toContain("WITH CHECK (user_id = auth.uid())");
    expect(sql).toContain("GRANT SELECT, INSERT, UPDATE ON public.user_review_feed_reads TO authenticated");
    expect(sql).toContain("REVOKE ALL ON public.user_review_feed_reads FROM PUBLIC");
    expect(sql).not.toContain("TO anon");
  });

  it("lista não lidas com INVOKER, ignora a própria resenha e limita a página", async () => {
    const sql = await readFile(migrationPath, "utf8");
    const unread = functionSql(sql, "get_unread_review_cursors");
    const seen = functionSql(sql, "has_unread_reviews");

    expect(unread).toContain("SECURITY INVOKER");
    expect(unread).not.toContain("SECURITY DEFINER");
    expect(unread).toContain("IF auth.uid() IS NULL THEN");
    expect(unread).toContain("LEAST(GREATEST(COALESCE(p_limit, 30), 1), 30)");
    expect(unread).toContain("r.user_id <> auth.uid()");
    expect(unread).toContain("r.created_at > s.seen_at");
    expect(unread).toContain("s.seen_id IS NULL OR r.id > s.seen_id");
    expect(unread).toContain("ORDER BY r.created_at DESC, r.id DESC");
    expect(seen).toContain("SECURITY INVOKER");
    expect(seen).not.toContain("SECURITY DEFINER");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.get_unread_review_cursors(integer) FROM PUBLIC",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.get_unread_review_cursors(integer) TO authenticated",
    );
  });

  it("só avança a marca de leitura e exige sessão para gravar", async () => {
    const sql = await readFile(migrationPath, "utf8");
    const mark = functionSql(sql, "mark_review_feed_seen");

    expect(mark).toContain("SECURITY INVOKER");
    expect(mark).not.toContain("SECURITY DEFINER");
    expect(mark).toContain("Sessão obrigatória para marcar resenhas como lidas.");
    expect(mark).toContain("r.user_id <> auth.uid()");
    expect(mark).toContain("public.user_review_feed_reads.seen_at < EXCLUDED.seen_at");
    expect(mark).toContain("public.user_review_feed_reads.seen_id < EXCLUDED.seen_id");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.mark_review_feed_seen() FROM PUBLIC",
    );
  });

  it("inicia contas existentes e novas em dia, sem badge retroativo", async () => {
    const sql = await readFile(migrationPath, "utf8");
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
    const sql = await readFile(migrationPath, "utf8");
    const unread = functionSql(sql, "get_unread_review_cursors");
    const mark = functionSql(sql, "mark_review_feed_seen");

    expect(unread).toContain("FROM public.book_reviews AS r");
    expect(unread).not.toContain("SECURITY DEFINER");
    expect(mark).toContain("FROM public.book_reviews AS r");
    expect(sql).toContain(
      "REVOKE ALL ON FUNCTION public.has_unread_reviews() FROM PUBLIC",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.has_unread_reviews() TO authenticated",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.mark_review_feed_seen() TO authenticated",
    );
    expect(sql).not.toContain("GRANT DELETE ON public.user_review_feed_reads");
    expect(sql).toContain("FOR UPDATE");
    expect(sql).toContain("USING (user_id = auth.uid())");
  });
});

function functionSql(sql: string, name: string) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  const next = sql.indexOf("CREATE OR REPLACE FUNCTION", start + 1);
  return sql.slice(start, next === -1 ? undefined : next);
}
