import { getDbFromRuntime } from "../database/d1/helpers";
import { dbD1 } from "../database/drizzle/db";
import { enhance, type UniversalMiddleware } from "@universal-middleware/core";

declare global {
  namespace Universal {
    interface Context {
      db: ReturnType<typeof dbD1>;
    }
  }
}

/** Pone `context.db` una sola vez por request; de ahí lo hereda `pageContext.db`. */
export const dbMiddleware: UniversalMiddleware = enhance(
  async (_request, context, runtime) => ({
    ...context,
    db: dbD1(await getDbFromRuntime(runtime)),
  }),
  { name: "cotizaciondigital:db-middleware", immutable: false },
);
