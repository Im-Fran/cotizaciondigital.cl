import { eq } from "drizzle-orm";
import { enhance, type UniversalHandler } from "@universal-middleware/core";
import { dbD1 } from "../../database/drizzle/db";
import { getDbFromRuntime } from "../../database/d1/helpers";
import { negocio } from "../../database/drizzle/schema/negocios";
import { crearNegocioSchema } from "../../shared/schemas/negocio";
import { logoSemillaSVG } from "../../shared/logo-semilla";
import { origenValido } from "../csrf";
import { env } from "../env";
import { claveLogo, validarLogoSubido, type LogoValidado } from "../negocios/logo";
import { ErrorNegocio, crearNegocio } from "../negocios/service";
import { jsonData, jsonError } from "./response";

/** POST /api/negocios (multipart): crea un negocio. Campos: nombre, rut, logoTipo, logoVariante, logo (archivo). */
export const crearNegocioHandler: UniversalHandler = enhance(
  async (request, context, runtime) => {
    const user = (context as { user?: { id: string } | null }).user;
    if (!user) return jsonError("NO_AUTENTICADO", "Ingresa para continuar.", 401);
    if (!origenValido(request, env.SITE_URL))
      return jsonError("ORIGEN_NO_PERMITIDO", "Origen no permitido.", 403);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return jsonError("SOLICITUD_INVALIDA", "No pudimos leer el formulario.", 400);
    }
    const parsed = crearNegocioSchema.safeParse({
      nombre: form.get("nombre"),
      rut: form.get("rut"),
      logoTipo: form.get("logoTipo") ?? undefined,
      logoVariante: form.get("logoVariante") ?? undefined,
    });
    if (!parsed.success) {
      return jsonError(
        "DATOS_INVALIDOS",
        "Revisa los datos del formulario.",
        422,
        parsed.error.flatten().fieldErrors,
      );
    }

    const id = crypto.randomUUID();
    let logo: LogoValidado | null = null;
    if (parsed.data.logoTipo === "propio") {
      const archivo = form.get("logo");
      if (!(archivo instanceof File))
        return jsonError("DATOS_INVALIDOS", "Sube tu logo o elige generar uno.", 422, {
          logo: ["Sube tu logo o elige generar uno."],
        });
      const r = await validarLogoSubido(archivo);
      if (!r.ok) return jsonError("LOGO_INVALIDO", r.mensaje, 422, { logo: [r.mensaje] });
      logo = r.logo;
    }

    // Primero el archivo y luego la fila: si la base falla, se borra el archivo huérfano.
    const r2Key = logo ? claveLogo(id) : null;
    if (logo && r2Key)
      await env.LOGOS.put(r2Key, logo.bytes, { httpMetadata: { contentType: logo.contentType } });

    try {
      const db = dbD1(await getDbFromRuntime(runtime));
      const creado = await crearNegocio(db, user.id, { ...parsed.data, id, logoR2Key: r2Key });
      return jsonData({ slug: creado.slug, id: creado.id }, 201);
    } catch (error) {
      if (r2Key) await env.LOGOS.delete(r2Key);
      if (error instanceof ErrorNegocio) {
        const mensaje =
          "Ya existe un negocio con este RUT. Pídele a su administrador que te invite.";
        return jsonError("RUT_DUPLICADO", mensaje, 409, { rut: [mensaje] });
      }
      console.error("crear_negocio_error", { error: String(error) });
      return jsonError("ERROR_INTERNO", "No pudimos crear el negocio. Inténtalo otra vez.", 500);
    }
  },
  {
    name: "cotizaciondigital:negocios-crear",
    path: "/api/negocios",
    method: "POST",
    immutable: false,
  },
);

/**
 * GET /api/logo/:id — logo de un negocio (subido o generado). Público: lo muestran las cotizaciones
 * que ve el cliente. El `id` es un UUID no adivinable. Se sirve con CSP sandbox y nosniff para que
 * un SVG nunca pueda ejecutar nada aunque alguien abra la URL directamente.
 */
export const logoHandler: UniversalHandler = enhance(
  async (request, _ctx, runtime) => {
    const id = new URL(request.url).pathname.split("/").pop() ?? "";
    const db = dbD1(await getDbFromRuntime(runtime));
    const [fila] = await db
      .select({
        rut: negocio.rut,
        nombre: negocio.nombre,
        variante: negocio.logoVariante,
        r2Key: negocio.logoR2Key,
        tipo: negocio.logoTipo,
      })
      .from(negocio)
      .where(eq(negocio.id, id))
      .limit(1);
    if (!fila) return jsonError("NO_ENCONTRADO", "Logo no encontrado.", 404);

    const seguridad = {
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "x-content-type-options": "nosniff",
      "cache-control": "public, max-age=300",
    };
    if (fila.tipo === "propio" && fila.r2Key) {
      const objeto = await env.LOGOS.get(fila.r2Key);
      if (objeto)
        return new Response(objeto.body, {
          headers: {
            ...seguridad,
            "content-type": objeto.httpMetadata?.contentType ?? "application/octet-stream",
          },
        });
    }
    return new Response(logoSemillaSVG(fila.rut, fila.nombre, fila.variante), {
      headers: { ...seguridad, "content-type": "image/svg+xml" },
    });
  },
  { name: "cotizaciondigital:logo", path: "/api/logo/:id", method: "GET", immutable: false },
);

export const negociosHandlers = [crearNegocioHandler, logoHandler];
