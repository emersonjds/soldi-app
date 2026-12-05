import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import type { VariantProps } from "class-variance-authority";
import * as React from "react";
import { Platform } from "react-native";

import { cn } from "@/shared/lib/utils";
import { Icon } from "@/shared/ui/icon";
import { TextClassContext } from "@/shared/ui/text";
import { toggleVariants } from "@/shared/ui/toggle";

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleVariants> | null>(null);

/** Brand pill switch of the Stitch Lançar frame. */
export const SEGMENT_GROUP = "flex-row gap-1 rounded-xl bg-muted p-1";
export const segmentItem = (selected: boolean) =>
  cn("h-11 flex-1 rounded-lg", selected ? "bg-brand" : "bg-transparent");
export const segmentText = (selected: boolean) =>
  cn("text-sm leading-5 font-semibold", selected ? "text-brand-foreground" : "text-foreground");

function ToggleGroup({
  className,
  variant,
  size,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof toggleVariants>) {
  return (
    <ToggleGroupPrimitive.Root
      className={cn(
        "flex flex-row items-center rounded-md shadow-none",
        Platform.select({ web: "w-fit" }),
        variant === "outline" && "shadow-sm shadow-black/5",
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size }}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
}

function useToggleGroupContext() {
  const context = React.useContext(ToggleGroupContext);
  if (context === null) {
    throw new Error("ToggleGroup compound components cannot be rendered outside the ToggleGroup component");
  }
  return context;
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  isFirst,
  isLast,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> &
  VariantProps<typeof toggleVariants> & {
    isFirst?: boolean;
    isLast?: boolean;
  }) {
  const context = useToggleGroupContext();
  const { value } = ToggleGroupPrimitive.useRootContext();

  return (
    <TextClassContext.Provider
      value={cn(
        "text-sm text-foreground font-medium",
        ToggleGroupPrimitive.utils.getIsSelected(value, props.value)
          ? "text-accent-foreground"
          : Platform.select({ web: "group-hover:text-muted-foreground" }),
      )}
    >
      <ToggleGroupPrimitive.Item
        className={cn(
          toggleVariants({
            variant: context.variant || variant,
            size: context.size || size,
          }),
          props.disabled && "opacity-50",
          ToggleGroupPrimitive.utils.getIsSelected(value, props.value) && "bg-accent",
          "min-w-0 shrink-0 rounded-none shadow-none",
          isFirst && "rounded-l-md",
          isLast && "rounded-r-md",
          (context.variant === "outline" || variant === "outline") && "border-l-0",
          (context.variant === "outline" || variant === "outline") && isFirst && "border-l",
          Platform.select({
            web: "flex-1 focus:z-10 focus-visible:z-10",
          }),
          className,
        )}
        // @rn-primitives sets aria-disabled from the group only; an item's own `disabled` must reach screen readers.
        aria-disabled={props.disabled}
        {...props}
      >
        {children}
      </ToggleGroupPrimitive.Item>
    </TextClassContext.Provider>
  );
}

function ToggleGroupIcon({ className, ...props }: React.ComponentProps<typeof Icon>) {
  const textClass = React.useContext(TextClassContext);
  return <Icon className={cn("size-4 shrink-0", textClass, className)} {...props} />;
}

export { ToggleGroup, ToggleGroupIcon, ToggleGroupItem };
