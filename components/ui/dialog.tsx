// Modal sobre React Aria Components. Va con RAC y no con Radix a propósito: los `Select` y `ComboBox`
// de `campos.tsx` abren su menú en un portal, y dentro de un modal de Radix ese portal cuenta como
// "exterior" (el clic en una opción no se registra). Con `Modal` de RAC conviven sin trabajo extra.
// Foco atrapado, Escape, clic fuera, `aria-modal` y título accesible vienen de la librería.
import { X } from "lucide-react";
import {
  cloneElement,
  createContext,
  useContext,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Button,
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
  Text,
} from "react-aria-components";
import { cn } from "@/lib/utils";

type Control = { abierto: boolean; setAbierto: (v: boolean) => void };
const Ctx = createContext<Control | null>(null);

/** Raíz: controlada (`open` + `onOpenChange`) o con estado propio (usa `DialogTrigger`). */
export function Dialog({
  open,
  onOpenChange,
  children,
}: {
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  children: ReactNode;
}) {
  const [interno, setInterno] = useState(false);
  const controlado = open !== undefined;
  const control: Control = {
    abierto: controlado ? open : interno,
    setAbierto: (v) => {
      if (!controlado) setInterno(v);
      onOpenChange?.(v);
    },
  };
  return <Ctx.Provider value={control}>{children}</Ctx.Provider>;
}

function useControl() {
  const c = useContext(Ctx);
  if (!c) throw new Error("DialogContent y DialogTrigger van dentro de <Dialog>");
  return c;
}

/** Abre el modal al presionar el hijo (un solo elemento, normalmente un `Button`). */
export function DialogTrigger({
  children,
}: {
  asChild?: boolean;
  children: ReactElement<{ onClick?: () => void }>;
}) {
  const { setAbierto } = useControl();
  return cloneElement(children, { onClick: () => setAbierto(true) });
}

export function DialogContent({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  children: ReactNode;
}) {
  const { abierto, setAbierto } = useControl();
  return (
    <ModalOverlay
      isOpen={abierto}
      onOpenChange={setAbierto}
      isDismissable
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-tinta/40 p-4 data-[entering]:animate-in data-[entering]:fade-in-0"
    >
      <Modal
        className={cn(
          "relative w-full max-w-lg rounded-lg border border-borde bg-blanco shadow-flotante",
          className,
        )}
      >
        <AriaDialog className="p-6 outline-none">
          {({ close }) => (
            <>
              <Heading slot="title" className="t-titulo-2 pr-12">
                {title}
              </Heading>
              {description ? (
                <Text slot="description" className="mt-1 block text-tinta-suave">
                  {description}
                </Text>
              ) : null}
              <div className="mt-4">{children}</div>
              <Button
                onPress={close}
                aria-label="Cerrar"
                className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-md text-tinta-suave outline-none hover:bg-naranjo-50 data-[focus-visible]:outline-2 data-[focus-visible]:outline-naranjo-700"
              >
                <X aria-hidden className="size-5" />
              </Button>
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
