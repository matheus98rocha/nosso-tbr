import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = resolve(process.cwd(), "supabase/migrations");
const migrationPath = resolve(
  migrationsDir,
  "20261225120000_stats_most_read_by_pages.sql",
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

  it("keeps page ranking live and breaks ties by books then name", async () => {
    const latest = await latestFunctionSql("get_reading_stats_by_reader");
    const migration = await readFile(migrationPath, "utf8");
    const overallAuthor = sliceBetween(latest, "overall_author AS", "genre_stats AS");
    const genreStats = sliceBetween(latest, "genre_stats AS", "month_stats AS");
    const filteredBooks = sliceBetween(latest, "filtered_books AS", "yearly_stats AS");
    const monthStats = sliceBetween(latest, "month_stats AS", "longest_book_stats AS");

    expect(latest).toBe(functionSql(migration, "get_reading_stats_by_reader"));
    expect(overallAuthor).toContain(
      "ORDER BY SUM(COALESCE(fb.pages, 0)) DESC, COUNT(*) DESC, a.name ASC",
    );
    expect(genreStats).toContain(
      "ORDER BY SUM(COALESCE(pages, 0)) DESC, COUNT(*) DESC, gender ASC",
    );
    expect(filteredBooks).toContain("r.reader_id = ANY (b.readers)");
    expect(filteredBooks).toContain("b.end_date IS NOT NULL");
    expect(genreStats).toContain("gender IS NOT NULL");
    expect(genreStats).toContain("btrim(gender) <> ''");
    expect(overallAuthor).toContain("FROM book_authors ba");
    expect(overallAuthor).not.toContain("PARTITION BY");
    expect(genreStats).toContain(
      "PARTITION BY EXTRACT(YEAR FROM end_date)::integer",
    );
    expect(monthStats).toContain("ORDER BY COUNT(*) DESC");
    expect(latest).toContain("IF auth.uid() IS NULL THEN");
    expect(latest).toContain("u.id = auth.uid()");
    expect(latest).toContain("SECURITY DEFINER");
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_reading_stats_by_reader(text) FROM PUBLIC",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.get_reading_stats_by_reader(text) FROM anon",
    );
    expect(migration).toContain(
      "GRANT EXECUTE ON FUNCTION public.get_reading_stats_by_reader(text) TO authenticated",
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

function sliceBetween(sql: string, startMarker: string, endMarker: string) {
  return sql.slice(sql.indexOf(startMarker), sql.indexOf(endMarker));
}
