import type { dbD1 } from "./database/drizzle/db";

declare global {
  namespace Vike {
    interface PageContextServer {
      db: ReturnType<typeof dbD1>;
      env: Env;
    }
  }
}

export {};
