import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "supabase/migrations/20261225120000_stats_most_read_by_pages.sql",
);

describe("stats most read by pages migration", () => {
  it("ranks most read author and genre by summed pages", async () => {
    const sql = await readFile(migrationPath, "utf8");
    const overallAuthor = sql.slice(
      sql.indexOf("overall_author AS"),
      sql.indexOf("genre_stats AS"),
    );
    const genreStats = sql.slice(
      sql.indexOf("genre_stats AS"),
      sql.indexOf("month_stats AS"),
    );

    expect(overallAuthor).toContain("SUM(COALESCE(fb.pages, 0)) DESC");
    expect(overallAuthor).not.toContain("ORDER BY COUNT(*) DESC");
    expect(genreStats).toContain("SUM(COALESCE(pages, 0)) DESC");
    expect(genreStats).not.toContain("ORDER BY COUNT(*) DESC");
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.get_reading_stats_by_reader");
  });
});
