import { z } from "zod";
import { contactoSchema, productoSchema } from "../../shared/schemas/catalogo";
import {
  ErrorCatalogo,
  actualizarContacto,
  archivarContacto,
  crearContacto,
  importarContactos,
  listarContactos,
} from "../catalogo/contactos";
import {
  actualizarProducto,
  crearProducto,
  listarCategorias,
  listarProductos,
} from "../catalogo/productos";
import { leerJson, negocioHandler } from "./negocio-handler";
import { jsonData, jsonError } from "./response";

const invalido = (error: z.ZodError) =>
  jsonError(
    "DATOS_INVALIDOS",
    "Revisa los datos del formulario.",
    422,
    error.flatten().fieldErrors,
  );
const noExiste = (que: string) => jsonError("NO_ENCONTRADO", `${que} no encontrado.`, 404);
const solicitudInvalida = () =>
  jsonError("SOLICITUD_INVALIDA", "No pudimos leer los datos enviados.", 400);

const duplicado = (e: unknown) => {
  if (!(e instanceof ErrorCatalogo)) throw e;
  return e.codigo === "RUT_DUPLICADO"
    ? jsonError("RUT_DUPLICADO", "Ya tienes un contacto con este RUT.", 409, {
        rut: ["Ya tienes un contacto con este RUT."],
      })
    : jsonError("SKU_DUPLICADO", "Ya tienes un producto con este código.", 409, {
        sku: ["Ya tienes un producto con este código."],
      });
};

const BASE = "/api/n/:negocio";

// ───────────────────────── Contactos ─────────────────────────

const listarContactosHandler = negocioHandler(
  { name: "contactos-listar", path: `${BASE}/contactos`, method: "GET" },
  async ({ request, db, negocio }) => {
    const archivados = new URL(request.url).searchParams.get("archivados") === "1";
    return jsonData({ contactos: await listarContactos(db, negocio.id, { archivados }) });
  },
);

const crearContactoHandler = negocioHandler(
  { name: "contactos-crear", path: `${BASE}/contactos`, method: "POST", escribe: true },
  async ({ request, db, negocio }) => {
    const cuerpo = await leerJson(request);
    if (cuerpo === undefined) return solicitudInvalida();
    const parsed = contactoSchema.safeParse(cuerpo);
    if (!parsed.success) return invalido(parsed.error);
    try {
      return jsonData({ id: await crearContacto(db, negocio.id, parsed.data) }, 201);
    } catch (e) {
      return duplicado(e);
    }
  },
);

const editarContactoHandler = negocioHandler(
  { name: "contactos-editar", path: `${BASE}/contactos/:id`, method: "PATCH", escribe: true },
  async ({ request, db, negocio, params }) => {
    const cuerpo = await leerJson(request);
    if (cuerpo === undefined) return solicitudInvalida();
    const parsed = contactoSchema.safeParse(cuerpo);
    if (!parsed.success) return invalido(parsed.error);
    try {
      return (await actualizarContacto(db, negocio.id, params.id!, parsed.data))
        ? jsonData({ id: params.id })
        : noExiste("Contacto");
    } catch (e) {
      return duplicado(e);
    }
  },
);

const archivarContactoHandler = negocioHandler(
  {
    name: "contactos-archivar",
    path: `${BASE}/contactos/:id/archivar`,
    method: "POST",
    escribe: true,
  },
  async ({ request, db, negocio, params }) => {
    const parsed = z.object({ archivado: z.boolean() }).safeParse(await leerJson(request));
    if (!parsed.success) return solicitudInvalida();
    return (await archivarContacto(db, negocio.id, params.id!, parsed.data.archivado))
      ? jsonData({ id: params.id, archivado: parsed.data.archivado })
      : noExiste("Contacto");
  },
);

const importarContactosHandler = negocioHandler(
  { name: "contactos-importar", path: `${BASE}/contactos-importar`, method: "POST", escribe: true },
  async ({ request, db, negocio }) => {
    const parsed = z
      .object({ filas: z.array(z.record(z.string(), z.unknown())).min(1).max(2000) })
      .safeParse(await leerJson(request));
    if (!parsed.success) return solicitudInvalida();
    return jsonData(await importarContactos(db, negocio.id, parsed.data.filas));
  },
);

// ───────────────────────── Productos ─────────────────────────

const listarProductosHandler = negocioHandler(
  { name: "productos-listar", path: `${BASE}/productos`, method: "GET" },
  async ({ request, db, negocio }) => {
    const inactivos = new URL(request.url).searchParams.get("inactivos") === "1";
    const [productos, categorias] = await Promise.all([
      listarProductos(db, negocio.id, { inactivos }),
      listarCategorias(db, negocio.id),
    ]);
    return jsonData({ productos, categorias });
  },
);

const crearProductoHandler = negocioHandler(
  { name: "productos-crear", path: `${BASE}/productos`, method: "POST", escribe: true },
  async ({ request, db, negocio }) => {
    const cuerpo = await leerJson(request);
    if (cuerpo === undefined) return solicitudInvalida();
    const parsed = productoSchema.safeParse(cuerpo);
    if (!parsed.success) return invalido(parsed.error);
    try {
      return jsonData({ id: await crearProducto(db, negocio.id, parsed.data) }, 201);
    } catch (e) {
      return duplicado(e);
    }
  },
);

const editarProductoHandler = negocioHandler(
  { name: "productos-editar", path: `${BASE}/productos/:id`, method: "PATCH", escribe: true },
  async ({ request, db, negocio, params }) => {
    const cuerpo = await leerJson(request);
    if (cuerpo === undefined) return solicitudInvalida();
    const parsed = productoSchema.safeParse(cuerpo);
    if (!parsed.success) return invalido(parsed.error);
    try {
      return (await actualizarProducto(db, negocio.id, params.id!, parsed.data))
        ? jsonData({ id: params.id })
        : noExiste("Producto");
    } catch (e) {
      return duplicado(e);
    }
  },
);

export const catalogoHandlers = [
  listarContactosHandler,
  crearContactoHandler,
  editarContactoHandler,
  archivarContactoHandler,
  importarContactosHandler,
  listarProductosHandler,
  crearProductoHandler,
  editarProductoHandler,
];
