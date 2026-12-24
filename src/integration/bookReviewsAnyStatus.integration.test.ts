import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = resolve(process.cwd(), "supabase/migrations");
const anyStatusMigrationPath = resolve(
  migrationsDir,
  "20261224030000_book_reviews_any_status.sql",
);

describe("book reviews any status migration contract", () => {
  it("a definição vigente do trigger aceita resenha em qualquer status", async () => {
    const latest = await latestFunctionSql("book_reviews_before_write");
    const migration = await readFile(anyStatusMigrationPath, "utf8");

    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.book_reviews_before_write()",
    );
    expect(latest).toBe(functionSql(migration, "book_reviews_before_write"));
    expect(latest).toContain("SECURITY INVOKER");
    expect(latest).not.toContain("SECURITY DEFINER");
    expect(latest).not.toContain("IS DISTINCT FROM 'finished'");
    expect(latest).not.toContain(
      "As estrelas ficam disponíveis quando a leitura está finalizada.",
    );
  });

  it("ainda recusa livro ausente, apara o texto e grava o status atual", async () => {
    const latest = await latestFunctionSql("book_reviews_before_write");
    const missingBook = latest.indexOf("IF v_status IS NULL THEN");
    const trim = latest.indexOf("NEW.content := btrim(NEW.content);");
    const unchanged = latest.indexOf(
      "IF TG_OP = 'UPDATE' AND NEW.content IS NOT DISTINCT FROM OLD.content THEN",
    );
    const statusWrite = latest.indexOf("NEW.reading_status := v_status;");

    expect(latest).toContain("Livro não encontrado para a resenha.");
    expect(latest).toContain("USING ERRCODE = 'P0002'");
    expect(missingBook).toBeGreaterThan(-1);
    expect(trim).toBeGreaterThan(missingBook);
    expect(unchanged).toBeGreaterThan(trim);
    expect(statusWrite).toBeGreaterThan(unchanged);
    expect(latest).toContain("IF TG_OP = 'UPDATE' THEN");
    expect(latest).toContain("NEW.updated_at := now();");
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
