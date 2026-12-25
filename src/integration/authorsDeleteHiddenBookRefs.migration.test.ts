import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationsDir = resolve(process.cwd(), "supabase/migrations");
const migrationPath = resolve(
  migrationsDir,
  "20261225193000_authors_delete_hidden_book_refs.sql",
);

describe("authors delete hidden book refs migration", () => {
  it("checa vínculos de livros sem o filtro de RLS do admin", async () => {
    const sql = await readFile(migrationPath, "utf8");

    expect(sql).toContain(
      "CREATE OR REPLACE FUNCTION public.author_has_book_references",
    );
    expect(sql).toContain("CREATE OR REPLACE FUNCTION public.delete_unused_author");
    expect(sql).toContain("SECURITY DEFINER");
    expect(sql).toContain("RAISE EXCEPTION 'Forbidden'");
    expect(sql).toContain("book_authors_author_id_idx");
    expect(sql).toContain("DROP POLICY IF EXISTS authors_delete_admin");
    expect(sql).toContain("NOT public.author_has_book_references(authors.id)");
    expect(sql).toContain("u.tier = 'admin'::public.user_tier");
  });

  it("mantém a checagem de vínculo e a exclusão atômica como regra vigente", async () => {
    const migration = await readFile(migrationPath, "utf8");
    const referencesFn = await latestFunctionSql("author_has_book_references");
    const deleteFn = await latestFunctionSql("delete_unused_author");
    const deletePolicy = await latestPolicySql("authors_delete_admin");

    expect(referencesFn).toBe(functionSql(migration, "author_has_book_references"));
    expect(deleteFn).toBe(functionSql(migration, "delete_unused_author"));
    expect(referencesFn).toContain("SECURITY DEFINER");
    expect(deleteFn).toContain("SECURITY DEFINER");
    expect(referencesFn).toContain("SET search_path = public");
    expect(deleteFn).toContain("SET search_path = public");
    expect(adminGateIndex(referencesFn)).toBeGreaterThan(-1);
    expect(adminGateIndex(referencesFn)).toBeLessThan(
      referencesFn.indexOf("FROM public.books b"),
    );
    expect(adminGateIndex(deleteFn)).toBeGreaterThan(-1);
    expect(adminGateIndex(deleteFn)).toBeLessThan(
      deleteFn.indexOf("author_has_book_references"),
    );
    expect(referencesFn).toContain("WHERE b.author_id = p_author_id");
    expect(referencesFn).toContain("WHERE ba.author_id = p_author_id");
    expect(referencesFn).not.toContain("readers");
    expect(referencesFn).not.toContain("chosen_by");
    expect(referencesFn).not.toContain("is_book_visible");
    expect(deleteFn).toContain("IF public.author_has_book_references(p_author_id) THEN");
    expect(deleteFn).toContain("RETURN false;");
    expect(deleteFn).toContain("DELETE FROM public.authors");
    expect(deletePolicy).toContain("NOT public.author_has_book_references(authors.id)");
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.author_has_book_references(uuid) FROM PUBLIC",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.author_has_book_references(uuid) FROM anon",
    );
    expect(migration).toContain(
      "GRANT EXECUTE ON FUNCTION public.author_has_book_references(uuid) TO authenticated",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.delete_unused_author(uuid) FROM PUBLIC",
    );
    expect(migration).toContain(
      "REVOKE ALL ON FUNCTION public.delete_unused_author(uuid) FROM anon",
    );
    expect(migration).toContain(
      "GRANT EXECUTE ON FUNCTION public.delete_unused_author(uuid) TO authenticated",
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

async function latestPolicySql(name: string) {
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  let latest = "";

  for (const file of files) {
    const sql = await readFile(resolve(migrationsDir, file), "utf8");
    const marker = `CREATE POLICY ${name}`;
    const start = sql.lastIndexOf(marker);
    if (start === -1) continue;
    latest = sql.slice(start);
  }

  return latest;
}

function functionSql(sql: string, name: string) {
  const start = sql.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  if (start === -1) return "";
  const next = sql.indexOf("CREATE OR REPLACE FUNCTION", start + 1);
  return sql.slice(start, next === -1 ? undefined : next);
}

function adminGateIndex(sql: string) {
  return sql.indexOf("u.tier = 'admin'::public.user_tier");
}
