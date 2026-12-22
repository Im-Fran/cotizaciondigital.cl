// Entry del Worker. Vike entrega el `fetch` (SSR + API) en `vike:server`; aquí se le suma el cron
// diario (`triggers.crons` en wrangler.jsonc), porque `+server.ts` solo puede exportar `fetch`.
import vike from "vike:server";
import { dbD1 } from "./database/drizzle/db";
import { enviarRecordatorios } from "./server/cotizaciones/notificar";
import { limpiarLimites } from "./server/limite";

export default {
  fetch: vike.fetch,
  async scheduled(_evento: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    const db = dbD1(env.DB);
    ctx.waitUntil(
      (async () => {
        const r = await enviarRecordatorios(db, env, env.SITE_URL, new Date(), env.PDFS);
        await limpiarLimites(db);
        console.log("cron_recordatorios", r);
      })(),
    );
  },
} satisfies ExportedHandler<Cloudflare.Env>;
