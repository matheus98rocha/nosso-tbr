import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = resolve(process.cwd(), "supabase/migrations");
const migrationPath = resolve(
  migrationsDir,
  "20261225190000_personal_author_genre_rankings.sql",
);

describe("personal author and genre rankings migration", () => {
  it("ranks the signed-in reader by summed pages", async () => {
    const sql = await readFile(migrationPath, "utf8");
    const authorFn = sql.slice(
      sql.indexOf("get_my_author_reading_ranking"),
      sql.indexOf("get_my_genre_reading_ranking"),
    );
    const genreFn = sql.slice(sql.indexOf("get_my_genre_reading_ranking"));

    expect(authorFn).toContain("SUM(COALESCE(b.pages, 0)) DESC");
    expect(authorFn).toContain("auth.uid() = ANY (b.readers)");
    expect(genreFn).toContain("SUM(COALESCE(b.pages, 0)) DESC");
    expect(genreFn).toContain("auth.uid() = ANY (b.readers)");
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.get_my_author_reading_ranking(integer) TO authenticated",
    );
    expect(sql).toContain(
      "GRANT EXECUTE ON FUNCTION public.get_my_genre_reading_ranking(integer) TO authenticated",
    );
  });

  it("keeps personal rankings scoped to finished books of the signed-in reader", async () => {
    const migration = await readFile(migrationPath, "utf8");
    const authorFn = await latestFunctionSql("get_my_author_reading_ranking");
    const genreFn = await latestFunctionSql("get_my_genre_reading_ranking");

    expect(authorFn).toBe(functionSql(migration, "get_my_author_reading_ranking"));
    expect(genreFn).toBe(functionSql(migration, "get_my_genre_reading_ranking"));
    expect(authorFn).toContain("SECURITY DEFINER");
    expect(genreFn).toContain("SECURITY DEFINER");
    expect(authorFn).toContain("IF auth.uid() IS NULL THEN");
    expect(genreFn).toContain("IF auth.uid() IS NULL THEN");
    expect(authorFn).toContain("b.end_date IS NOT NULL");
    expect(genreFn).toContain("b.end_date IS NOT NULL");
    expect(authorFn).toContain("JOIN public.book_authors ba ON ba.book_id = b.id");
    expect(genreFn).toContain("b.gender IS NOT NULL");
    expect(genreFn).toContain("btrim(b.gender) <> ''");
    expect(authorFn).toContain(
      "ORDER BY SUM(COALESCE(b.pages, 0)) DESC, COUNT(*) DESC, a.name ASC",
    );
    expect(genreFn).toContain(
      "ORDER BY SUM(COALESCE(b.pages, 0)) DESC, COUNT(*) DESC, b.gender ASC",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_my_author_reading_ranking(integer) FROM PUBLIC",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_my_author_reading_ranking(integer) FROM anon",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_my_genre_reading_ranking(integer) FROM PUBLIC",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_my_genre_reading_ranking(integer) FROM anon",
    );
  });
});

async function latestFunctionSql(name: string) {
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  let latest = "";

  for (const file of files) {
    const sql = await readFile(resolve(migrationsDir, file), "utf8");
    const extracted = functionSql(sql, name);
    if (extracted) latest = extracted;
  }

  return latest;
}

function functionSql(sql: string, name: string) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  if (start === -1) return "";
  const next = sql.indexOf("CREATE OR REPLACE FUNCTION", start + 1);
  return sql.slice(start, next === -1 ? undefined : next);
}
