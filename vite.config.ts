import vike from "vike/plugin";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

// Versión que se muestra en el footer y en el HTML. En CI sale del tag (`0.0.1.dev`); en local es "local".
const version = process.env.APP_VERSION?.trim() || "local";
const commit = (process.env.GITHUB_SHA ?? "").slice(0, 7) || "local";

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version), __APP_COMMIT__: JSON.stringify(commit) },
  plugins: [vike(), react(), tailwindcss(), cloudflare({ viteEnvironment: { name: "ssr" } })],
  // `.claude/` es scratch del agente (worktrees, checkpoints). Sin esto, Vike ve los `+Page.tsx`
  // de cada worktree abierto como páginas nuevas del proyecto.
  server: { watch: { ignored: ["**/.claude/**"] } },
  build: { rolldownOptions: { external: ["wrangler"] } },
  resolve: { alias: { "@": new URL("./", import.meta.url).pathname } },
});
