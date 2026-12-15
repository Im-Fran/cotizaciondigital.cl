import { enhance, type UniversalHandler } from "@universal-middleware/core";
import { jsonData } from "./response";
import { env } from "../env";

/** Healthcheck: confirma que el Worker responde y en qué ambiente corre. No toca la base. */
export const healthHandler: UniversalHandler = enhance(
  async () => jsonData({ status: "ok", environment: env.ENVIRONMENT }),
  { name: "cotizaciondigital:health", path: "/api/health", method: "GET", immutable: false },
);
