import { z } from "zod";
import { MAX_MONTO_CLP } from "../mascaras";

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa ${max} caracteres o menos`)
    .nullish()
    .transform((v) => (v ? v : null));

export const VALIDEZ_DIAS = [7, 15, 30] as const;
export const MAX_LINEAS = 100;

export const lineaSchema = z.object({
  /** `null` en una línea libre. Si viene, el servidor comprueba que sea un producto de este negocio. */
  productoId: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  nombre: z
    .string()
    .trim()
    .min(1, "Escribe el nombre de la línea")
    .max(120, "Usa 120 caracteres o menos"),
  unidad: z.string().trim().min(1, "Escribe la unidad").max(40, "Usa 40 caracteres o menos"),
  cantidad: z
    .number({ error: "Escribe la cantidad" })
    .int("La cantidad es un número entero")
    .min(1, "La cantidad mínima es 1")
    .max(99_999, "La cantidad es demasiado alta"),
  precioNeto: z
    .number({ error: "Escribe el precio" })
    .int("El precio va en pesos, sin decimales")
    .min(0, "El precio no puede ser negativo")
    .max(MAX_MONTO_CLP, "El precio es demasiado alto"),
});

/** Lo que el editor guarda (autoguardado). Los totales NO vienen del cliente: el servidor los recalcula. */
export const guardarCotizacionSchema = z.object({
  contactoId: z
    .string()
    .nullish()
    .transform((v) => v ?? null),
  validezDias: z
    .number()
    .refine(
      (v): v is (typeof VALIDEZ_DIAS)[number] => (VALIDEZ_DIAS as readonly number[]).includes(v),
      "La validez es de 7, 15 o 30 días",
    ),
  descuentoPct: z
    .number()
    .int("El descuento es un porcentaje entero")
    .min(0, "El descuento va de 0 a 100 %")
    .max(100, "El descuento va de 0 a 100 %"),
  condiciones: textoOpcional(4000),
  lineas: z.array(lineaSchema).max(MAX_LINEAS, `Una cotización admite hasta ${MAX_LINEAS} líneas`),
});

export type GuardarCotizacionInput = z.infer<typeof guardarCotizacionSchema>;
export type LineaInput = z.infer<typeof lineaSchema>;

export const POR_PAGINA = 25;
