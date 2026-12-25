import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261225190000_personal_author_genre_rankings.sql",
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
});
