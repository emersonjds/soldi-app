import * as ProgressPrimitive from "@rn-primitives/progress";

import { cn } from "@/shared/lib/utils";

// ponytail: RNR's spring indicator dropped; a static width, animate it when a screen asks for it.
function Progress({
  className,
  value,
  indicatorClassName,
  ...props
}: React.ComponentProps<typeof ProgressPrimitive.Root> & {
  indicatorClassName?: string;
}) {
  return (
    <ProgressPrimitive.Root
      className={cn("relative h-2 w-full overflow-hidden rounded-full bg-primary/20", className)}
      value={value}
      {...props}
    >
      <ProgressPrimitive.Indicator
        testID="progress-indicator"
        style={{ width: `${value ?? 0}%` }}
        className={cn("h-full bg-foreground", indicatorClassName)}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };
