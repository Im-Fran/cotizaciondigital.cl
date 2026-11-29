import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest(async () => {
      const migrations = await readD1Migrations(
        path.join(import.meta.dirname, "database/migrations"),
      );
      return {
        main: "./tests/worker.ts",
        wrangler: { configPath: "./wrangler.jsonc" },
        miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
      };
    }),
  ],
  test: {
    setupFiles: ["./tests/apply-migrations.ts"],
    // `.claude/` porque los worktrees viven dentro del repo; `docs/` trae código de referencia.
    exclude: ["**/node_modules/**", "**/dist/**", ".claude/**", "docs/**"],
  },
});
