import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CampoRut, CampoTelefono, CampoTexto } from "@/components/ui/campos";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Errores, erroresDeApi, erroresDeZod } from "@/lib/formularios";
import { useGuardarContacto, type ContactoDatos } from "@/lib/queries";
import { mascaraRut, mascaraTelefono } from "@/shared/mascaras";
import { contactoSchema } from "@/shared/schemas/catalogo";

type Estado = {
  nombre: string;
  rut: string;
  nombreAtencion: string;
  correo: string;
  telefono: string;
  direccion: string;
  correosCopia: string;
  notas: string;
};

const vacio: Estado = {
  nombre: "",
  rut: "",
  nombreAtencion: "",
  correo: "",
  telefono: "",
  direccion: "",
  correosCopia: "",
  notas: "",
};

const desdeContacto = (c: ContactoDatos): Estado => ({
  nombre: c.nombre,
  rut: c.rut ? mascaraRut(c.rut) : "",
  nombreAtencion: c.nombreAtencion ?? "",
  correo: c.correo ?? "",
  telefono: c.telefono ? mascaraTelefono(c.telefono) : "",
  direccion: c.direccion ?? "",
  correosCopia: c.correosCopia.join(", "),
  notas: c.notas ?? "",
});

/** Alta y edición de contacto en un modal. Valida con el mismo esquema Zod que el servidor. */
export function FormContacto({
  slug,
  abierto,
  onCerrar,
  contacto,
  onGuardado,
}: {
  slug: string;
  abierto: boolean;
  onCerrar: () => void;
  /** Si viene, se edita; si no, se crea. */
  contacto?: ContactoDatos | null;
  onGuardado?: (id: string) => void;
}) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent
        title={contacto ? "Editar contacto" : "Agregar contacto"}
        description="Solo el nombre es obligatorio, pero para enviarle una cotización necesitas su correo."
        className="max-h-[90dvh] max-w-xl overflow-y-auto"
      >
        {/* Se remonta al abrir para partir siempre desde los datos del contacto (o vacío). */}
        {abierto ? (
          <Cuerpo
            key={contacto?.id ?? "nuevo"}
            slug={slug}
            contacto={contacto}
            onCerrar={onCerrar}
            onGuardado={onGuardado}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function Cuerpo({
  slug,
  contacto,
  onCerrar,
  onGuardado,
}: {
  slug: string;
  contacto?: ContactoDatos | null;
  onCerrar: () => void;
  onGuardado?: (id: string) => void;
}) {
  const [v, setV] = useState<Estado>(contacto ? desdeContacto(contacto) : vacio);
  const [errores, setErrores] = useState<Errores>({});
  const guardar = useGuardarContacto(slug);
  const set = (k: keyof Estado) => (valor: string) => setV((a) => ({ ...a, [k]: valor }));

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    const parsed = contactoSchema.safeParse(v);
    if (!parsed.success) return setErrores(erroresDeZod(parsed.error));
    setErrores({});
    try {
      const { id } = await guardar.mutateAsync({ id: contacto?.id, datos: v });
      toast.success(contacto ? "Contacto actualizado" : "Contacto agregado");
      onGuardado?.(id);
      onCerrar();
    } catch (e) {
      setErrores(erroresDeApi(e));
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="grid gap-4">
      <CampoTexto
        label="Nombre (empresa o persona)"
        value={v.nombre}
        onChange={set("nombre")}
        error={errores.nombre}
        isRequired
        maxLength={120}
        autoComplete="off"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoRut
          label="RUT"
          value={v.rut}
          onChange={set("rut")}
          error={errores.rut}
          description="Opcional."
        />
        <CampoTexto
          label="Persona de atención"
          value={v.nombreAtencion}
          onChange={set("nombreAtencion")}
          error={errores.nombreAtencion}
          autoComplete="off"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          label="Correo"
          type="email"
          inputMode="email"
          value={v.correo}
          onChange={set("correo")}
          error={errores.correo}
          autoComplete="off"
        />
        <CampoTelefono
          label="Teléfono"
          value={v.telefono}
          onChange={set("telefono")}
          error={errores.telefono}
        />
      </div>
      <CampoTexto
        label="Dirección"
        value={v.direccion}
        onChange={set("direccion")}
        error={errores.direccion}
        autoComplete="off"
      />
      <CampoTexto
        label="Correos con copia"
        value={v.correosCopia}
        onChange={set("correosCopia")}
        error={errores.correosCopia}
        description="Hasta 5, separados por coma. Reciben copia de cada cotización."
        autoComplete="off"
      />
      <CampoTexto
        label="Notas"
        value={v.notas}
        onChange={set("notas")}
        error={errores.notas}
        multiline
      />
      {errores.general ? (
        <p role="alert" className="rounded-md bg-peligro-suave px-4 py-3 text-peligro">
          {errores.general}
        </p>
      ) : null}
      <div className="flex justify-end gap-3 border-t border-borde pt-4">
        <Button type="button" variant="secundario" onClick={onCerrar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardar.isPending}>
          {guardar.isPending ? "Guardando…" : contacto ? "Guardar cambios" : "Agregar contacto"}
        </Button>
      </div>
    </form>
  );
}
