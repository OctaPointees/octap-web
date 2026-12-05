/**
 * A customer's phone number as the console shows it: its last 4 digits only, `•••• 5678` (OCT-280).
 * Core gives the full number, for the API and the CSV export; no screen shows it in full.
 */
export function maskPhone(phoneNumber: string): string;
export function maskPhone(phoneNumber: string | null | undefined): string | null;
export function maskPhone(phoneNumber: string | null | undefined): string | null {
  if (!phoneNumber) return null;
  const digits = phoneNumber.replace(/\D/g, '');
  return `•••• ${digits.slice(-4)}`;
}
