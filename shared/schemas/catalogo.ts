import { z } from "zod";
import {
  MAX_MONTO_CLP,
  errorTelefono,
  normalizarCorreo,
  normalizarRut,
  normalizarTelefono,
  parsearCorreos,
  validarCorreo,
  validarRutCompleto,
} from "../mascaras";

/** Texto opcional: recorta, y vacío pasa a `null` (en la base no se guardan cadenas vacías). */
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa ${max} caracteres o menos`)
    .nullish()
    .transform((v) => (v ? v : null));

// ───────────────────────── Contacto ─────────────────────────

export const contactoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre del contacto")
    .max(120, "Usa 120 caracteres o menos"),
  rut: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? v : null))
    .refine(
      (v) => v === null || validarRutCompleto(v),
      "El RUT no es válido. Revisa el dígito verificador",
    )
    .transform((v) => (v ? normalizarRut(v) : null)),
  nombreAtencion: textoOpcional(120),
  correo: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? normalizarCorreo(v) : null))
    .refine(
      (v) => v === null || validarCorreo(v),
      "El correo no es válido. Revisa que tenga @ y dominio",
    ),
  telefono: z
    .string()
    .trim()
    .nullish()
    .transform((v) => (v ? v : null))
    .transform((v, ctx) => {
      if (v === null) return null;
      const e164 = normalizarTelefono(v);
      if (!e164)
        ctx.addIssue({ code: "custom", message: errorTelefono(v) ?? "El teléfono no es válido." });
      return e164;
    }),
  direccion: textoOpcional(200),
  /** Lista de correos: llega como arreglo o como texto separado por coma, espacio o punto y coma. */
  correosCopia: z
    .union([z.array(z.string()), z.string()])
    .nullish()
    .transform((v, ctx) => {
      const texto = Array.isArray(v) ? v.join(",") : (v ?? "");
      const { validos, invalidos } = parsearCorreos(texto);
      if (invalidos.length)
        ctx.addIssue({
          code: "custom",
          message: `Estos correos no son válidos: ${invalidos.join(", ")}`,
        });
      if (validos.length > 5)
        ctx.addIssue({ code: "custom", message: "Puedes poner hasta 5 correos en copia." });
      return validos.slice(0, 5);
    }),
  notas: textoOpcional(1000),
});

export type ContactoInput = z.infer<typeof contactoSchema>;

// ───────────────────────── Producto ─────────────────────────

export const productoSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .nullish()
    .transform((v) => (v ? v : null))
    .refine(
      (v) => v === null || /^[A-Z0-9_-]{1,20}$/.test(v),
      "El código usa solo letras, números, guion y guion bajo (máx. 20)",
    ),
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre del producto")
    .max(120, "Usa 120 caracteres o menos"),
  unidad: z
    .string()
    .trim()
    .min(1, "Escribe la unidad (por ejemplo, Por unidad)")
    .max(40, "Usa 40 caracteres o menos"),
  categoria: textoOpcional(40),
  precioNeto: z
    .number({ error: "Escribe el precio neto" })
    .int("El precio va en pesos, sin decimales")
    .min(0, "El precio no puede ser negativo")
    .max(MAX_MONTO_CLP, "El precio es demasiado alto"),
  activo: z.boolean().default(true),
});

export type ProductoInput = z.infer<typeof productoSchema>;
