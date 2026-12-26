import { useState } from "react";
import { toast } from "sonner";
import { Head } from "vike-react/Head";
import { AppShell } from "@/components/app/Header";
import { Insignia, type EstadoCotizacion } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CampoBusqueda,
  CampoMonto,
  CampoRut,
  CampoSku,
  CampoSugerido,
  CampoTelefono,
  CampoTexto,
  GrupoOpciones,
  Interruptor,
  OpcionTarjeta,
  Selector,
} from "@/components/ui/campos";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Table, Td, Th } from "@/components/ui/table";
import { formatoCLP } from "@/shared/formato";
import { errorTelefono, validarRutCompleto } from "@/shared/mascaras";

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
  const [nombre, setNombre] = useState("");
  const [rut, setRut] = useState("");
  const [telefono, setTelefono] = useState("");
  const [monto, setMonto] = useState("");
  const [sku, setSku] = useState("");
  const [validez, setValidez] = useState("15");
  const [categoria, setCategoria] = useState("");
  const [tipo, setTipo] = useState("a");
  const [notas, setNotas] = useState("");
  const [busqueda, setBusqueda] = useState("");
  return (
    <AppShell
      negocio={{
        id: "demo",
        logoTipo: "generado",
        slug: "demo",
        nombre: "Panadería Los Aromos",
        rut: "76.123.456-0",
        logoVariante: 0,
      }}
      usuario={{ nombre: "Fran Solis" }}
      activa="cotizaciones"
    >
      <Head>
        <meta name="robots" content="noindex" />
      </Head>
      <h1 className="t-titulo-1">Componentes base</h1>
      <p className="mt-1 mb-8 text-tinta-suave">Catálogo interno. Datos ficticios.</p>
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
          <h2 className="t-subtitulo">Campos con formato chileno</h2>
          <CampoTexto
            label="Nombre"
            value={nombre}
            onChange={setNombre}
            description="Así aparece en tus cotizaciones."
          />
          <CampoRut
            label="RUT"
            value={rut}
            onChange={setRut}
            error={
              rut.length >= 11 && !validarRutCompleto(rut)
                ? "Revisa el dígito verificador del RUT."
                : null
            }
            description="Escribe solo números; los puntos y el guion se ponen solos."
          />
          <CampoTelefono
            label="Teléfono"
            value={telefono}
            onChange={setTelefono}
            error={errorTelefono(telefono)}
          />
          <CampoMonto
            label="Precio neto"
            value={monto}
            onChange={setMonto}
            description="En pesos, sin decimales."
          />
          <CampoSku label="Código" value={sku} onChange={setSku} />
        </Card>
        <Card className="grid content-start gap-4">
          <h2 className="t-subtitulo">Selección</h2>
          <Selector
            label="Validez"
            value={validez}
            onChange={setValidez}
            opciones={[
              { id: "7", etiqueta: "7 días" },
              { id: "15", etiqueta: "15 días" },
              { id: "30", etiqueta: "30 días" },
            ]}
          />
          <CampoSugerido
            label="Categoría"
            value={categoria}
            onChange={setCategoria}
            sugerencias={["Panes", "Pasteles", "Servicios"]}
            description="Elige una existente o escribe una nueva."
          />
          <GrupoOpciones label="Tipo" value={tipo} onChange={setTipo}>
            <OpcionTarjeta value="a" titulo="Opción A" texto="Con texto de ayuda" />
            <OpcionTarjeta value="b" titulo="Opción B" texto="Se elige con las flechas" />
          </GrupoOpciones>
          <CampoTexto label="Notas" value={notas} onChange={setNotas} multiline />
          <CampoBusqueda
            label="Buscar"
            value={busqueda}
            onChange={setBusqueda}
            placeholder="Buscar por nombre"
          />
        </Card>
        <Card className="grid content-start gap-4 md:col-span-2">
          <h2 className="t-subtitulo">Interruptor, modal y aviso</h2>
          <Interruptor isSelected={iva} onChange={setIva}>
            Mostrar precios con IVA
          </Interruptor>
          <div className="flex gap-3">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="secundario">Abrir modal</Button>
              </DialogTrigger>
              <DialogContent title="Nuevo contacto" description="Agrega a quién le vas a cotizar.">
                <CampoTexto label="Nombre" value={nombre} onChange={setNombre} />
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
