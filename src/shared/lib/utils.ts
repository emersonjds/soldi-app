import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Knows the global.css type scale, or it would read `text-label-md` as a color and drop `text-foreground`. */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "display-currency",
        "display-currency-mobile",
        "display-cents",
        "headline-lg",
        "headline-md",
        "headline-sm",
        "body-lg",
        "body-md",
        "label-md",
        "label-sm",
        "caption",
      ],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
