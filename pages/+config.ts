import type { Config } from "vike/types";
import vikeReact from "vike-react/config";

// https://vike.dev/config
const config: Config = {
  title: "CotizacionDigital",
  description:
    "Arma cotizaciones con tu marca, envíalas por correo y sigue cada una hasta que te respondan.",
  lang: "es-CL",
  // Nonce por request para el script de hidratación; lo autoriza pages/+headersResponse.ts.
  csp: { nonce: true },
  // El usuario de la sesión viaja al cliente (nombre, correo y foto; nunca tokens).
  passToClient: ["user"],
  extends: [vikeReact],
};

export default config;
