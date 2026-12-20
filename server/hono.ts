import { authHandlers } from "./api/auth";
import { catalogoHandlers } from "./api/catalogo";
import { cotizacionesHandlers } from "./api/cotizaciones";
import { healthHandler } from "./api/health";
import { negociosHandlers } from "./api/negocios";
import { publicaHandlers } from "./api/publica";
import { authSessionMiddleware } from "./auth/middleware";
import { dbMiddleware } from "./db-middleware";
import vike from "@vikejs/hono";
import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";

function getApp() {
  const app = new Hono();

  // Cabeceras de seguridad en toda respuesta. Va ANTES de `vike(...)`: en Hono un `app.use` solo
  // envuelve a los handlers registrados después. La CSP NO va acá: la emite
  // pages/+headersResponse.ts con el nonce por request (secureHeaders la sobrescribiría).
  app.use("*", secureHeaders({ xFrameOptions: "DENY" }));
  // Versión desplegada en cada respuesta, para depurar errores y comprobar un deploy con curl.
  app.use("*", async (c, next) => {
    await next();
    c.res.headers.set("X-App-Version", __APP_VERSION__);
  });

  // Todo se registra dentro de `vike(...)` para que toda respuesta pase por el mismo pipeline.
  vike(app, [
    dbMiddleware,
    authSessionMiddleware,
    healthHandler,
    ...authHandlers,
    ...negociosHandlers,
    ...catalogoHandlers,
    ...cotizacionesHandlers,
    ...publicaHandlers,
  ]);

  return app;
}

export const app = getApp();
