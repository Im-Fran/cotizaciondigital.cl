// Controles de formulario sobre React Aria Components: teclado, foco, lectores de pantalla y
// asociación label/ayuda/error resueltos por la librería; aquí solo se estilizan con los tokens.
// Los campos con formato chileno (RUT, teléfono, monto, SKU) son wrappers de `CampoTexto` con la
// máscara de `shared/mascaras.ts`: la máscara es comodidad, el servidor valida siempre.
import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button,
  Checkbox,
  ComboBox,
  FieldError,
  Group,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  NumberField,
  Popover,
  Radio,
  RadioGroup,
  Select,
  SelectValue,
  Switch,
  Text,
  TextArea,
  TextField,
} from "react-aria-components";
import { cn } from "@/lib/utils";
import { mascaraMonto, mascaraRut, mascaraSku, mascaraTelefono } from "@/shared/mascaras";

// Borde `borde-campo` (contraste de control), radio 10, foco naranjo-700 + anillo naranjo-100.
const control =
  "w-full rounded-md border border-borde-campo bg-blanco px-3 text-[15px] text-tinta outline-none transition-colors duration-150 placeholder:text-tinta-suave data-[focused]:border-naranjo-700 data-[focus-visible]:ring-[3px] data-[focus-visible]:ring-naranjo-100 data-[invalid]:border-peligro data-[disabled]:opacity-45";
const etiqueta = "text-[13px] leading-[18px] font-medium text-tinta";
const ayuda = "t-pequeno text-tinta-suave";

type CampoBase = {
  label: string;
  value: string;
  onChange: (valor: string) => void;
  /** Texto de ayuda bajo el campo. */
  description?: string;
  /** Mensaje de error; si existe el campo queda inválido y el error se anuncia. */
  error?: string | null;
  placeholder?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  name?: string;
  className?: string;
  autoComplete?: string;
};

type CampoTextoProps = CampoBase & {
  multiline?: boolean;
  type?: "text" | "email" | "tel" | "search";
  inputMode?: "text" | "numeric" | "tel" | "email" | "search";
  maxLength?: number;
  /** Máscara aplicada en cada cambio (p. ej. `mascaraRut`). */
  mask?: (entrada: string) => string;
};

export function CampoTexto({
  label,
  value,
  onChange,
  description,
  error,
  multiline,
  mask,
  className,
  maxLength,
  inputMode,
  type,
  ...resto
}: CampoTextoProps) {
  return (
    <TextField
      {...resto}
      validationBehavior="aria"
      value={value}
      onChange={(v) => onChange(mask ? mask(v) : v)}
      isInvalid={!!error}
      type={type}
      inputMode={inputMode}
      maxLength={maxLength}
      className={cn("grid gap-1.5", className)}
    >
      <Label className={etiqueta}>{label}</Label>
      {multiline ? (
        <TextArea className={cn(control, "min-h-24 py-2")} />
      ) : (
        <Input className={cn(control, "h-11")} />
      )}
      {description && !error ? (
        <Text slot="description" className={ayuda}>
          {description}
        </Text>
      ) : null}
      <FieldError className="t-pequeno text-peligro">{error}</FieldError>
    </TextField>
  );
}

type CampoFormato = Omit<CampoTextoProps, "mask" | "inputMode" | "type" | "multiline">;

/** RUT con máscara `76.123.456-0` en vivo. Valida con `validarRutCompleto` (ver los esquemas Zod). */
export const CampoRut = (p: CampoFormato) => (
  <CampoTexto {...p} mask={mascaraRut} inputMode="text" autoComplete="off" maxLength={12} />
);
/** Teléfono chileno con máscara `+56 9 1234 5678`; se guarda como E.164. */
export const CampoTelefono = (p: CampoFormato) => (
  <CampoTexto
    {...p}
    mask={mascaraTelefono}
    type="tel"
    inputMode="tel"
    autoComplete="tel"
    maxLength={18}
  />
);
/** Monto en pesos con máscara `$1.250.000`; se guarda como entero. */
export const CampoMonto = (p: CampoFormato) => (
  <CampoTexto {...p} mask={mascaraMonto} inputMode="numeric" autoComplete="off" maxLength={12} />
);
/** Código de producto: mayúsculas, `A-Z 0-9 - _`, máx. 20. */
export const CampoSku = (p: CampoFormato) => (
  <CampoTexto {...p} mask={mascaraSku} autoComplete="off" maxLength={20} />
);

// ───────────────────────── Selector ─────────────────────────

export type Opcion = { id: string; etiqueta: string };

const opcionClase =
  "flex min-h-11 cursor-default items-center rounded-sm px-3 outline-none data-[focused]:bg-naranjo-50 data-[selected]:font-semibold";

/** Lista desplegable accesible (React Aria `Select`): reemplaza al `<select>` nativo. */
export function Selector({
  label,
  value,
  onChange,
  opciones,
  description,
  error,
  isDisabled,
  className,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  opciones: Opcion[];
  description?: string;
  error?: string | null;
  isDisabled?: boolean;
  className?: string;
}) {
  return (
    <Select
      validationBehavior="aria"
      selectedKey={value}
      onSelectionChange={(k) => k != null && onChange(String(k))}
      isInvalid={!!error}
      isDisabled={isDisabled}
      className={cn("grid gap-1.5", className)}
    >
      <Label className={etiqueta}>{label}</Label>
      <Button className={cn(control, "flex h-11 items-center justify-between text-left")}>
        <SelectValue />
        <ChevronDown aria-hidden className="size-4 text-tinta-suave" />
      </Button>
      {description && !error ? (
        <Text slot="description" className={ayuda}>
          {description}
        </Text>
      ) : null}
      <FieldError className="t-pequeno text-peligro">{error}</FieldError>
      <Popover className="w-(--trigger-width) rounded-md border border-borde bg-blanco p-1 shadow-flotante">
        <ListBox className="max-h-60 overflow-auto outline-none">
          {opciones.map((o) => (
            <ListBoxItem key={o.id} id={o.id} textValue={o.etiqueta} className={opcionClase}>
              {o.etiqueta}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}

/** Campo con sugerencias que además acepta un valor nuevo (p. ej. la categoría de un producto). */
export function CampoSugerido({
  label,
  value,
  onChange,
  sugerencias,
  description,
  error,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (valor: string) => void;
  sugerencias: string[];
  description?: string;
  error?: string | null;
  placeholder?: string;
  className?: string;
}) {
  const filtradas = sugerencias.filter(
    (s) => s.toLowerCase().includes(value.trim().toLowerCase()) && s !== value,
  );
  return (
    <ComboBox
      validationBehavior="aria"
      allowsCustomValue
      menuTrigger="focus"
      inputValue={value}
      onInputChange={onChange}
      onSelectionChange={(k) => k != null && onChange(String(k))}
      items={filtradas.map((s) => ({ id: s }))}
      isInvalid={!!error}
      className={cn("grid gap-1.5", className)}
    >
      <Label className={etiqueta}>{label}</Label>
      <Input placeholder={placeholder} className={cn(control, "h-11")} />
      {description && !error ? (
        <Text slot="description" className={ayuda}>
          {description}
        </Text>
      ) : null}
      <FieldError className="t-pequeno text-peligro">{error}</FieldError>
      <Popover className="w-(--trigger-width) rounded-md border border-borde bg-blanco p-1 shadow-flotante">
        <ListBox className="max-h-60 overflow-auto outline-none">
          {(item: { id: string }) => (
            <ListBoxItem id={item.id} textValue={item.id} className={opcionClase}>
              {item.id}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

// ───────────────────────── Interruptor y opciones ─────────────────────────

/** Interruptor con área táctil de 44 px; la etiqueta es parte del control. */
export function Interruptor({
  children,
  isSelected,
  onChange,
  isDisabled,
}: {
  children: ReactNode;
  isSelected: boolean;
  onChange: (v: boolean) => void;
  isDisabled?: boolean;
}) {
  return (
    <Switch
      isSelected={isSelected}
      onChange={onChange}
      isDisabled={isDisabled}
      className="group flex min-h-11 cursor-default items-center gap-3 data-[disabled]:opacity-45"
    >
      <span className="flex h-6 w-11 shrink-0 items-center rounded-full bg-borde-campo px-0.5 transition-colors duration-150 group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-naranjo-700 group-data-[selected]:bg-naranjo-700">
        <span className="size-5 rounded-full bg-blanco shadow transition-transform duration-150 group-data-[selected]:translate-x-5" />
      </span>
      {children}
    </Switch>
  );
}

/** Casilla con área táctil de 44 px; el texto de la etiqueta es parte del control. */
export function Casilla({
  children,
  isSelected,
  onChange,
  error,
}: {
  children: ReactNode;
  isSelected: boolean;
  onChange: (v: boolean) => void;
  error?: string | null;
}) {
  return (
    <div className="grid gap-1">
      <Checkbox
        isSelected={isSelected}
        onChange={onChange}
        isInvalid={!!error}
        validationBehavior="aria"
        className="group flex min-h-11 cursor-default items-start gap-3 py-2"
      >
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm border-2 border-borde-campo bg-blanco transition-colors duration-150 group-data-[focus-visible]:outline-2 group-data-[focus-visible]:outline-offset-2 group-data-[focus-visible]:outline-naranjo-700 group-data-[invalid]:border-peligro group-data-[selected]:border-naranjo-700 group-data-[selected]:bg-naranjo-700">
          <Check
            aria-hidden
            className="size-4 text-blanco opacity-0 group-data-[selected]:opacity-100"
          />
        </span>
        <span className="text-[15px] leading-6">{children}</span>
      </Checkbox>
      {error ? (
        <p role="alert" className="t-pequeno text-peligro">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Grupo de opciones tipo tarjeta (una sola elegible), con flechas del teclado y `fieldset` implícito. */
export function GrupoOpciones({
  label,
  value,
  onChange,
  children,
  className,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <RadioGroup value={value} onChange={onChange} className="grid gap-1.5">
      <Label className={etiqueta}>{label}</Label>
      <div className={cn("grid gap-3 sm:grid-cols-2", className)}>{children}</div>
    </RadioGroup>
  );
}

export function OpcionTarjeta({
  value,
  titulo,
  texto,
}: {
  value: string;
  titulo: string;
  texto: string;
}) {
  return (
    <Radio
      value={value}
      className="block cursor-default rounded-lg border-2 border-borde p-4 outline-none transition-colors duration-150 data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-naranjo-700 data-[hovered]:bg-naranjo-50/50 data-[selected]:border-naranjo-700 data-[selected]:bg-naranjo-50"
    >
      <span className="block font-semibold">{titulo}</span>
      <span className="t-pequeno text-tinta-suave">{texto}</span>
    </Radio>
  );
}

// ───────────────────────── Combobox por id y cantidad ─────────────────────────

/** Combobox con búsqueda que elige UNA opción de una lista cerrada (p. ej. el contacto de una cotización). */
export function ComboOpciones({
  label,
  value,
  onChange,
  opciones,
  placeholder,
  description,
  error,
  isDisabled,
  className,
}: {
  label: string;
  /** Id elegido, o `null` si no hay. */
  value: string | null;
  onChange: (id: string | null) => void;
  opciones: Opcion[];
  placeholder?: string;
  description?: string;
  error?: string | null;
  isDisabled?: boolean;
  className?: string;
}) {
  return (
    <ComboBox
      validationBehavior="aria"
      menuTrigger="focus"
      selectedKey={value}
      onSelectionChange={(k) => onChange(k == null ? null : String(k))}
      defaultItems={opciones}
      isInvalid={!!error}
      isDisabled={isDisabled}
      className={cn("grid gap-1.5", className)}
    >
      <Label className={etiqueta}>{label}</Label>
      <Input placeholder={placeholder} className={cn(control, "h-11")} />
      {description && !error ? (
        <Text slot="description" className={ayuda}>
          {description}
        </Text>
      ) : null}
      <FieldError className="t-pequeno text-peligro">{error}</FieldError>
      <Popover className="w-(--trigger-width) rounded-md border border-borde bg-blanco p-1 shadow-flotante">
        <ListBox
          className="max-h-60 overflow-auto outline-none"
          renderEmptyState={() => <p className="px-3 py-2 text-tinta-suave">Sin resultados</p>}
        >
          {(o: Opcion) => (
            <ListBoxItem id={o.id} textValue={o.etiqueta} className={opcionClase}>
              {o.etiqueta}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}

/** Cantidad entera con botones − y +, flechas del teclado y mínimo 1. Objetivos táctiles de 44 px. */
export function CampoCantidad({
  label,
  value,
  onChange,
  min = 1,
  max = 99_999,
  isDisabled,
  className,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  isDisabled?: boolean;
  className?: string;
}) {
  const boton =
    "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-tinta outline-none transition-colors duration-150 hover:bg-naranjo-50 data-[disabled]:opacity-45 data-[focus-visible]:outline-2 data-[focus-visible]:outline-naranjo-700";
  return (
    <NumberField
      aria-label={label}
      value={value}
      onChange={(n) => onChange(Number.isFinite(n) ? n : min)}
      minValue={min}
      maxValue={max}
      step={1}
      isDisabled={isDisabled}
      formatOptions={{ maximumFractionDigits: 0, useGrouping: false }}
      className={className}
    >
      <Group className="flex items-center rounded-md border border-borde-campo bg-blanco data-[focus-within]:border-naranjo-700 data-[focus-within]:ring-[3px] data-[focus-within]:ring-naranjo-100">
        <Button slot="decrement" aria-label="Menos" className={boton}>
          <Minus aria-hidden className="size-4" />
        </Button>
        <Input
          className="monto h-11 w-full min-w-0 bg-transparent text-center text-[15px] outline-none"
          inputMode="numeric"
        />
        <Button slot="increment" aria-label="Más" className={boton}>
          <Plus aria-hidden className="size-4" />
        </Button>
      </Group>
    </NumberField>
  );
}
