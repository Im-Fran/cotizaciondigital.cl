import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/** Interruptor con área táctil de 44 px (el `<label>` envolvente la amplía). */
export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-transparent bg-borde-campo transition-colors duration-150 data-[state=checked]:bg-naranjo-700 disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 translate-x-0.5 rounded-full bg-blanco shadow transition-transform duration-150 data-[state=checked]:translate-x-[22px]" />
    </SwitchPrimitive.Root>
  );
}
