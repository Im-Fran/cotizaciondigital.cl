import { z } from "zod";
import { normalizarRut, validarRutCompleto } from "../mascaras";

export { normalizarRut };

export const crearNegocioSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, "Escribe el nombre de tu negocio")
    .max(80, "Usa 80 caracteres o menos"),
  rut: z
    .string()
    .trim()
    .min(1, "Escribe el RUT")
    .refine(validarRutCompleto, "El RUT no es válido. Revisa el dígito verificador")
    .transform(normalizarRut),
  logoTipo: z.enum(["generado", "propio"]).default("generado"),
  logoVariante: z.coerce.number().int().min(0).max(9999).default(0),
});

export type CrearNegocioInput = z.infer<typeof crearNegocioSchema>;

export const ROLES = ["administrador", "emisor", "solo_lectura"] as const;
export type Rol = (typeof ROLES)[number];
