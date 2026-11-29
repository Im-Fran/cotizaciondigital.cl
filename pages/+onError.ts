import type { Config } from "vike/types";

// https://vike.dev/onError — Vike ya llama a console.error() antes de invocar este hook, así que
// solo agregamos contexto de la URL para poder correlacionar el error con la request que lo causó.
export const onError: Config["onError"] = (error, pageContext) => {
  console.error("vike_render_error", { url: pageContext?.urlOriginal, error });
};
