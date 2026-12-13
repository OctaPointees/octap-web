/**
 * The legal pages: which path shows which page, and the shape of each page (its sections, and how
 * many paragraphs and list items each has). The words live in `locales/<lang>/legal.json`, as
 * `legal.<page>.<section>.title`, `.p1`…, `.li1`… and `.a1`…. Kept apart from `LegalPage.tsx`, which may only
 * export components (react-refresh).
 */

export type LegalPageId = 'privacy' | 'terms';

/** The address on the legal pages and in the footer (the support email on the Google consent screen). */
export const CONTACT_EMAIL = 'mndkhanh@gmail.com';

/** The date both pages were last changed, shown under the title. */
export const LEGAL_UPDATED = '2026-12-13';

/** The legal page a path shows, or null for the landing page. A trailing slash is ignored. */
export function legalPageFor(pathname: string): LegalPageId | null {
  const path = pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/privacy') return 'privacy';
  if (path === '/terms') return 'terms';
  return null;
}

export interface LegalSection {
  id: string;
  paragraphs?: number;
  items?: number;
  /** Paragraphs after the list, as `.a1`…. */
  after?: number;
}

export const LEGAL_SECTIONS: Record<LegalPageId, LegalSection[]> = {
  privacy: [
    { id: 'about', paragraphs: 2 },
    { id: 'who', paragraphs: 1, items: 3 },
    { id: 'business', paragraphs: 1, items: 5 },
    { id: 'members', paragraphs: 1, items: 5, after: 1 },
    { id: 'visitors', paragraphs: 1 },
    { id: 'google', paragraphs: 1, items: 6, after: 1 },
    { id: 'use', paragraphs: 1, items: 5, after: 1 },
    { id: 'public', paragraphs: 1, items: 3 },
    { id: 'providers', paragraphs: 1, items: 7, after: 1 },
    { id: 'retention', items: 6 },
    { id: 'rights', items: 4 },
    { id: 'security', items: 3 },
    { id: 'changes', paragraphs: 1 },
    { id: 'contact', paragraphs: 1 },
  ],
  terms: [
    { id: 'service', paragraphs: 1 },
    { id: 'accounts', paragraphs: 2 },
    { id: 'businesses', paragraphs: 2 },
    { id: 'points', paragraphs: 2 },
    { id: 'use', paragraphs: 1, items: 4 },
    { id: 'public', paragraphs: 1 },
    { id: 'fees', paragraphs: 1 },
    { id: 'availability', paragraphs: 1 },
    { id: 'liability', paragraphs: 1 },
    { id: 'ending', paragraphs: 1 },
    { id: 'law', paragraphs: 1 },
    { id: 'contact', paragraphs: 1 },
  ],
};
