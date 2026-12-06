import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Join class names and resolve Tailwind conflicts, so a component's
 * defaults can be overridden from outside:
 *   cn("px-4 py-2", "px-6") → "py-2 px-6"
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
