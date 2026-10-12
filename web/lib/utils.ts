import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * The `cn` helper every 21st.dev / shadcn component expects at `@/lib/utils`.
 * Keeping it here means components drop in without modification.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
