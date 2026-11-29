// Entry de relleno para vitest-pool-workers: los tests solo necesitan los bindings (env.DB, etc.),
// no el `+server.ts` real de Vike, que es un módulo virtual que esbuild no resuelve.
export default {
  fetch: () => new Response("ok"),
};
