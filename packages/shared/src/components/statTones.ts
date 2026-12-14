/**
 * A figure card's colour, by what its figure is about. Plain hex rather than theme tokens: they only
 * tint the card's corner and its icon, so they need no light and dark pair of their own.
 */
export const STAT_TONES = {
  blue: '#3b82f6', // how many: requests, calls, deliveries
  green: '#16a34a', // went well: succeeded, delivered, live
  red: '#dc2626', // went wrong: failed, errors
  amber: '#d97706', // time: latency, last seen, expiring soon
  violet: '#7c3aed', // people, organizations and keys
  teal: '#0d9488', // points and tools
  slate: '#64748b', // set aside: drafts, expired, reversed
} as const;

export type StatTone = keyof typeof STAT_TONES;
