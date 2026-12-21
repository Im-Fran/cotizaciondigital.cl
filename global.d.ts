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

declare global {
  /** Versión de la app (el tag de git, o "local") y commit corto; los inyecta Vite con `define`. */
  const __APP_VERSION__: string;
  const __APP_COMMIT__: string;
}

export {};

// Alias virtual de Vike: la entrada del servidor (`fetch`) que arma `+server.ts`.
declare module "vike:server" {
  const entrada: { fetch: (request: Request, ...args: never[]) => Response | Promise<Response> };
  export default entrada;
}
