import { z } from "zod";

/** Motivos de rechazo que ofrece la vista del cliente (docs/PROMPT.md §6.10). */
export const MOTIVOS_RECHAZO = {
  precio: "El precio es muy alto",
  plazos: "No calza con mis plazos",
  otra_opcion: "Elegimos otra opción",
  otro: "Otro motivo",
} as const;
export type MotivoRechazo = keyof typeof MOTIVOS_RECHAZO;

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Usa ${max} caracteres o menos`)
    .nullish()
    .transform((v) => (v ? v : null));

export const aceptarSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe tu nombre").max(80, "Usa 80 caracteres o menos"),
  ordenCompra: texto(40),
  acepto: z.literal(true, "Marca que aceptas el detalle, el total y las condiciones"),
});

export const rechazarSchema = z.object({
  motivo: z.enum(Object.keys(MOTIVOS_RECHAZO) as [MotivoRechazo, ...MotivoRechazo[]], {
    error: "Elige un motivo",
  }),
  comentario: texto(1000),
});

export type AceptarInput = z.infer<typeof aceptarSchema>;
export type RechazarInput = z.infer<typeof rechazarSchema>;
