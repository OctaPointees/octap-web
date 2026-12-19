/** What the documents show about a company's new founder; Core needs it to approve. */
export interface FounderPapers {
  kind: 'REPRESENTATIVE' | 'LETTER' | null;
  signedOn: string;
  expiresOn: string;
}
export const NO_PAPERS: FounderPapers = { kind: null, signedOn: '', expiresOn: '' };

export const papersReady = ({ kind, signedOn, expiresOn }: FounderPapers) =>
  kind === 'REPRESENTATIVE' || (kind === 'LETTER' && !!signedOn && !!expiresOn);

/** As Core's `authorization`: the letter's dates, or null for the legal representative. */
export const authorizationOf = ({ kind, signedOn, expiresOn }: FounderPapers) =>
  kind === 'LETTER' ? { signedOn, expiresOn } : null;
