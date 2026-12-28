import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

/**
 * What a new server asks of the database before it can answer anyone.
 *
 * It used to run the whole schema, and after a deploy on 28 December 2026
 * pages that read the database hung for minutes. Now it asks one question and
 * runs the schema only when the answer is no.
 */

process.env.DATABASE_URL = "postgres://nobody@127.0.0.1:1/none";
const require = createRequire(import.meta.url);

let ran: string[] = [];
let applied = new Set<string>();
let firstError: { code: string } | null = null;
let columns: string[] = [];

const sql = Object.assign(async (parts: TemplateStringsArray, ...v: unknown[]) => {
  const q = parts.join("?");
  ran.push(q);
  if (q.includes("from capx.schema_applied")) {
    if (firstError) throw firstError;
    return applied.has(v[0] as string) ? [{ ok: 1 }] : [];
  }
  if (q.includes("insert into capx.schema_applied")) applied.add(v[0] as string);
  if (q.includes("information_schema.columns")) return columns.map((name) => ({ name }));
  return [];
}, { unsafe: async (q: string) => { ran.push(q); return []; }, json: (v: unknown) => v });

const pg = require.resolve("postgres");
require.cache[pg] = { id: pg, filename: pg, loaded: true, exports: () => sql, children: [], paths: [] } as never;
const dbFile = require.resolve("../src/lib/db.ts");

/** A new server: the module loaded afresh, as a cold start does. */
const start = async () => {
  delete require.cache[dbFile];
  ran = [];
  const { migrate } = require(dbFile);
  await migrate();
  return ran.length;
};

test("the first server applies the schema and the next ones only ask", async () => {
  firstError = { code: "42P01" };
  assert.ok(await start() > 100);
  assert.match(ran.at(-2)!, /insert into capx\.schema_applied/, "noted only once all of it has run");
  firstError = null;
  assert.equal(await start(), 2);
});

test("a schema that has changed is applied, whatever ran before", async () => {
  applied = new Set(["an older build's"]);
  assert.ok(await start() > 100);
});

test("a database that is unwell is reported, not altered", async () => {
  firstError = { code: "57P03" };
  await assert.rejects(start());
  assert.equal(ran.length, 1);
  firstError = null;
});

test("a column that is there already never locks its table", async () => {
  applied = new Set(); columns = ["users.partner_ref"];
  await start();
  const alters = ran.filter((q) => q.startsWith("alter table"));
  assert.ok(alters.length > 40);
  assert.ok(!alters.some((q) => q.includes("capx.users") && q.includes(" partner_ref ")));
});

test("indexes come after the columns they are built on", async () => {
  applied = new Set(); columns = [];
  await start();
  const at = (s: string) => ran.findIndex((q) => q.includes(s));
  assert.ok(at("exists applied_ip text") < at("partners_applied_ip_idx"), "or a new database cannot be set up at all");
});
