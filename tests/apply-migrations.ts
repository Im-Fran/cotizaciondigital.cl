import { applyD1Migrations, env } from "cloudflare:test";
import { beforeAll } from "vitest";
import type { D1Migration } from "@cloudflare/vitest-plugin";

beforeAll(async () => {
  const migrations = (env as unknown as { TEST_MIGRATIONS: D1Migration[] }).TEST_MIGRATIONS;
  await applyD1Migrations(env.DB, migrations);
});
