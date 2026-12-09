import { getPool } from "@scaffold/db";
import * as schema from "@scaffold/db/schema";
import { drizzle } from "drizzle-orm/node-postgres";
import { getTableName, isTable } from "drizzle-orm";

// The schema is applied with db:push and no migrations are committed, so a fresh test
// database has no tables, and a reused one may hold tables from an earlier run. drizzle-kit's
// pushSchema is not idempotent against existing tables (it can hit its data-loss prompt and
// call process.exit), so drop the app's own tables first and push onto an empty database.
// This runs once per run instead of in every test file. Without DATABASE_URL the DB suites
// skip themselves.
export default async function setup() {
  if (!process.env.DATABASE_URL) return;
  const pool = getPool();
  const tables = Object.values(schema).filter(isTable).map((t) => `"${getTableName(t)}"`);
  await pool.query(`DROP TABLE IF EXISTS ${tables.join(", ")} CASCADE`);

  const { pushSchema } = await import("drizzle-kit/api");
  // drizzle-kit exits the process on a failed prompt; turn that into a normal error.
  const realExit = process.exit;
  process.exit = ((code?: number) => {
    throw new Error(`drizzle-kit pushSchema exited with code ${code}`);
  }) as typeof process.exit;
  try {
    const { apply } = await pushSchema(schema, drizzle(pool) as never);
    await apply();
  } finally {
    process.exit = realExit;
  }
}
