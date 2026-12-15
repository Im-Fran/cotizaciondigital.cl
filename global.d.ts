import type { dbD1 } from "./database/drizzle/db";
import type { UsuarioSesion } from "./server/auth/sesion";

declare global {
  namespace Vike {
    interface PageContextServer {
      db: ReturnType<typeof dbD1>;
      env: Env;
    }
    interface PageContext {
      /** Lo pone authSessionMiddleware; viaja al cliente por `passToClient`. */
      user?: UsuarioSesion | null;
    }
  }
}

export {};
