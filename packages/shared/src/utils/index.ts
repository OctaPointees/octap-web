import { twMerge } from 'tailwind-merge';
import clsx, { type ClassArray } from 'clsx';

export const cn = (...inputs: ClassArray) => {
  return twMerge(clsx(inputs));
};
export { wait } from './wait';
export { maskPhone } from './phone';
export { localDay } from './localDay';
