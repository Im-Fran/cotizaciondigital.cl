import { Check, Lock } from "lucide-react";
import { useData } from "vike-react/useData";
import { Button } from "@/components/ui/button";
import { Insignia } from "@/components/ui/badge";
import type { Data } from "./+data";

const BENEFICIOS = [
  "Gratis, sin límite de cotizaciones",
  "Varios negocios en una sola cuenta",
  "Tus clientes aceptan desde el correo",
];

export default function Page() {
  const { error, loginHref } = useData<Data>();
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      {/* Panel de marca: naranjo-500 es identidad, por eso el texto va en tinta (nunca blanco pequeño). */}
      <section className="flex flex-col gap-6 bg-naranjo-500 px-6 py-8 md:justify-between md:px-16 md:py-16">
        <img
          src="/brand/logo-horizontal-blanco.svg"
          alt="CotizacionDigital"
          className="h-10 w-auto self-start"
        />
        <div className="max-w-xl">
          <h1 className="t-display text-tinta max-md:text-[32px] max-md:leading-9">
            Cotiza en minutos.
            <br />
            Cierra con una firma.
          </h1>
          <p className="t-subtitulo mt-6 font-normal text-tinta">
            Arma cotizaciones con el logo de tu negocio, envíalas a tus contactos y sigue cada una
            hasta que te digan que sí.
          </p>
        </div>
        <div
          aria-hidden
          className="hidden max-w-md rounded-xl bg-blanco p-6 shadow-flotante md:block"
        >
          <div className="flex items-start justify-between">
            <span className="t-pequeno text-tinta-suave">Cotización N° 0042</span>
            <Insignia estado="aceptada" />
          </div>
          <p className="mt-3 font-semibold">Panadería Los Aromos</p>
          <div className="mt-4 flex items-end justify-between border-t border-borde pt-4">
            <span className="t-pequeno text-tinta-suave">Total con IVA</span>
            <span className="monto text-[28px] leading-8 font-bold">$1.487.500</span>
          </div>
        </div>
      </section>

      <main className="flex items-center bg-superficie px-6 py-12 md:px-16">
        <div className="mx-auto w-full max-w-md">
          <h2 className="t-titulo-1">Ingresa a tu cuenta</h2>
          <p className="mt-3 text-tinta-suave">
            Usamos tu cuenta FranciscoSolis: la misma para todos los servicios, sin contraseñas
            nuevas.
          </p>
          {error ? (
            <p role="alert" className="mt-6 rounded-md bg-peligro-suave px-4 py-3 text-peligro">
              {error}
            </p>
          ) : null}
          <Button asChild size="lg" className="mt-8 w-full">
            <a href={loginHref}>
              <Lock aria-hidden />
              Continuar con FranciscoSolis
            </a>
          </Button>
          <div className="my-8 flex items-center gap-4 text-tinta-suave">
            <span className="h-px flex-1 bg-borde" />
            <span className="t-pequeno">¿Primera vez?</span>
            <span className="h-px flex-1 bg-borde" />
          </div>
          <p className="text-tinta-suave">
            Con el mismo botón creas tu cuenta. Después registras tu negocio con nombre, RUT y logo,
            y listo.
          </p>
          <ul className="mt-6 grid gap-3">
            {BENEFICIOS.map((b) => (
              <li key={b} className="flex items-center gap-3">
                <Check aria-hidden className="size-5 text-naranjo-700" />
                {b}
              </li>
            ))}
          </ul>
          <p className="t-pequeno mt-10 text-tinta-suave">
            Hecho con ☕ por{" "}
            <a
              href="https://fsolism.cl"
              className="text-naranjo-700 underline hover:text-naranjo-800"
            >
              FranciscoSolis E.I.R.L.
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
