import { useState } from "react";
import { toast } from "sonner";
import { Head } from "vike-react/Head";
import { AppShell } from "@/components/app/Header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Insignia, type EstadoCotizacion } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, Td, Th } from "@/components/ui/table";
import { formatoCLP } from "@/shared/formato";

const ESTADOS: EstadoCotizacion[] = [
  "borrador",
  "enviada",
  "aceptada",
  "rechazada",
  "vencida",
  "anulada",
];

export default function Page() {
  const [iva, setIva] = useState(false);
  return (
    <AppShell
      negocio={{
        id: "demo",
        logoTipo: "generado",
        slug: "demo",
        nombre: "Panadería Los Aromos",
        rut: "76.123.456-7",
        logoVariante: 0,
      }}
      usuario={{ nombre: "Fran Solis" }}
      activa="cotizaciones"
    >
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <h1 className="t-titulo-1">Componentes base</h1>
      <p className="mt-1 mb-8 text-tinta-suave">Catálogo interno de la fase 1. Datos ficticios.</p>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="grid gap-4">
          <h2 className="t-subtitulo">Botones</h2>
          <div className="flex flex-wrap gap-3">
            <Button>Enviar cotización</Button>
            <Button variant="secundario">Guardar borrador</Button>
            <Button variant="fantasma">Cancelar</Button>
            <Button variant="peligro">Anular</Button>
            <Button disabled>Deshabilitado</Button>
          </div>
        </Card>
        <Card className="grid gap-4">
          <h2 className="t-subtitulo">Insignias de estado</h2>
          <div className="flex flex-wrap gap-2">
            {ESTADOS.map((e) => (
              <Insignia key={e} estado={e} />
            ))}
          </div>
        </Card>
        <Card className="grid gap-4">
          <h2 className="t-subtitulo">Campos</h2>
          <Field
            label="Nombre del negocio"
            htmlFor="c-nombre"
            help="Así aparece en tus cotizaciones."
          >
            <Input id="c-nombre" aria-describedby="c-nombre-help" />
          </Field>
          <Field label="RUT" htmlFor="c-rut" error="El RUT no es válido.">
            <Input id="c-rut" aria-invalid aria-describedby="c-rut-error" />
          </Field>
          <Field label="Validez" htmlFor="c-validez">
            <Select id="c-validez" defaultValue="15">
              <option value="7">7 días</option>
              <option value="15">15 días</option>
              <option value="30">30 días</option>
            </Select>
          </Field>
          <Field label="Notas" htmlFor="c-notas">
            <Textarea id="c-notas" />
          </Field>
        </Card>
        <Card className="grid content-start gap-4">
          <h2 className="t-subtitulo">Interruptor, modal y aviso</h2>
          <div className="flex min-h-11 items-center gap-3">
            <Switch id="c-iva" checked={iva} onCheckedChange={setIva} />
            <label htmlFor="c-iva">Mostrar precios con IVA</label>
          </div>
          <div className="flex gap-3">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="secundario">Abrir modal</Button>
              </DialogTrigger>
              <DialogContent title="Nuevo contacto" description="Agrega a quién le vas a cotizar.">
                <Field label="Nombre" htmlFor="m-nombre">
                  <Input id="m-nombre" />
                </Field>
              </DialogContent>
            </Dialog>
            <Button variant="secundario" onClick={() => toast.success("Guardado")}>
              Mostrar aviso
            </Button>
          </div>
        </Card>
        <Card className="md:col-span-2">
          <h2 className="t-subtitulo mb-3">Tabla</h2>
          <Table>
            <thead>
              <tr>
                <Th>Folio</Th>
                <Th>Cliente</Th>
                <Th numeric>Total</Th>
                <Th>Estado</Th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>N° 0048</Td>
                <Td>Constructora Peñalolén</Td>
                <Td numeric>{formatoCLP(1250000)}</Td>
                <Td>
                  <Insignia estado="enviada" />
                </Td>
              </tr>
              <tr>
                <Td>N° 0047</Td>
                <Td>Café Central</Td>
                <Td numeric>{formatoCLP(89990)}</Td>
                <Td>
                  <Insignia estado="aceptada" />
                </Td>
              </tr>
            </tbody>
          </Table>
        </Card>
      </div>
    </AppShell>
  );
}
