import vike from "vike/plugin";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [vike(), react(), tailwindcss(), cloudflare({ viteEnvironment: { name: "ssr" } })],
  // `.claude/` es scratch del agente (worktrees, checkpoints). Sin esto, Vike ve los `+Page.tsx`
  // de cada worktree abierto como páginas nuevas del proyecto.
  server: { watch: { ignored: ["**/.claude/**"] } },
  build: { rolldownOptions: { external: ["wrangler"] } },
  resolve: { alias: { "@": new URL("./", import.meta.url).pathname } },
});
