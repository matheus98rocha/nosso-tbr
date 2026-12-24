import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = resolve(process.cwd(), "supabase/migrations");
const finishedOrAbandonedMigrationPath = resolve(
  migrationsDir,
  "20261224030000_book_reviews_finished_or_abandoned.sql",
);

describe("book reviews finished or abandoned migration contract", () => {
  it("a definição vigente do trigger aceita resenha só em finalizado ou abandonado", async () => {
    const latest = await latestFunctionSql("book_reviews_before_write");
    const migration = await readFile(finishedOrAbandonedMigrationPath, "utf8");

    expect(migration).toContain(
      "CREATE OR REPLACE FUNCTION public.book_reviews_before_write()",
    );
    expect(latest).toBe(functionSql(migration, "book_reviews_before_write"));
    expect(latest).toContain("SECURITY INVOKER");
    expect(latest).not.toContain("SECURITY DEFINER");
    expect(latest).toContain("IS DISTINCT FROM 'finished'");
    expect(latest).toContain("IS DISTINCT FROM 'abandoned'");
    expect(latest).toContain(
      "A resenha fica disponível quando a leitura está finalizada ou abandonada.",
    );
    expect(migration).toContain("ALTER COLUMN stars DROP NOT NULL");
  });

  it("a avaliação privada continua restrita à leitura finalizada", async () => {
    const ratingsSql = await readFile(
      resolve(migrationsDir, "20260518120000_book_reading_ratings.sql"),
      "utf8",
    );
    const later = await laterMigrationSql("20260518120000_book_reading_ratings.sql");

    expect(ratingsSql).toContain(
      "CREATE POLICY book_reading_ratings_insert_finished_participant",
    );
    expect(ratingsSql).toContain(
      "CREATE POLICY book_reading_ratings_update_finished_participant",
    );
    expect(policySql(ratingsSql, "book_reading_ratings_insert_finished_participant")).toContain(
      "b.status = 'finished'::public.book_status",
    );
    expect(policySql(ratingsSql, "book_reading_ratings_update_finished_participant")).toContain(
      "b.status = 'finished'::public.book_status",
    );
    expect(later).not.toContain("DROP POLICY book_reading_ratings_insert_finished_participant");
    expect(later).not.toContain("DROP POLICY book_reading_ratings_update_finished_participant");
    expect(later).not.toContain(
      "CREATE POLICY book_reading_ratings_insert_finished_participant",
    );
    expect(later).not.toContain(
      "CREATE POLICY book_reading_ratings_update_finished_participant",
    );
  });

  it("ainda recusa livro ausente, apara o texto e grava o status atual", async () => {
    const latest = await latestFunctionSql("book_reviews_before_write");
    const missingBook = latest.indexOf("IF v_status IS NULL THEN");
    const statusGate = latest.indexOf("IS DISTINCT FROM 'abandoned'");
    const trim = latest.indexOf("NEW.content := btrim(NEW.content);");
    const statusWrite = latest.indexOf("NEW.reading_status := v_status;");

    expect(latest).toContain("Livro não encontrado para a resenha.");
    expect(latest).toContain("USING ERRCODE = 'P0002'");
    expect(missingBook).toBeGreaterThan(-1);
    expect(statusGate).toBeGreaterThan(missingBook);
    expect(trim).toBeGreaterThan(statusGate);
    expect(statusWrite).toBeGreaterThan(trim);
    expect(latest).toContain("IF TG_OP = 'UPDATE' AND (");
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

function policySql(sql: string, name: string) {
  const start = sql.indexOf(`CREATE POLICY ${name}`);
  if (start === -1) return "";
  const next = sql.indexOf("CREATE POLICY", start + 1);
  return sql.slice(start, next === -1 ? undefined : next);
}

async function laterMigrationSql(afterFile: string) {
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql") && file > afterFile)
    .sort();
  const chunks = await Promise.all(
    files.map((file) => readFile(resolve(migrationsDir, file), "utf8")),
  );
  return chunks.join("\n");
}
