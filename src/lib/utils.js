import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Join class names, letting later Tailwind classes win over earlier ones. */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
