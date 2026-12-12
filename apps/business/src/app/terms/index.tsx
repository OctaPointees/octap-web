import { Link } from 'react-router';
import { t } from '@octap/shared/i18n';

const SECTIONS = (): Array<{ title: string; body: string[] }> => [
  {
    get title() {
      return t('terms.terms.whoDoesWhat');
    },

    body: [
      t('terms.terms.yourBusinessIssuesThePointsAnd'),
      t('terms.terms.octapProvidesTheTechnologyThatRecords'),
    ],
  },
  {
    get title() {
      return t('terms.terms.whatOctapIsResponsibleFor');
    },

    body: [
      t('terms.terms.recordingEachInstructionYourBusinessSend'),
      t('terms.terms.keepingTheKeysThatSignThose'),
      t('terms.terms.protectingThePersonalDataItProcesses'),
    ],
  },
  {
    get title() {
      return t('terms.terms.pointsAndVouchers');
    },

    body: [t('terms.terms.pointsAndVouchersHaveNoCash')],
  },
];

/** The OctaP Terms: public, readable without signing in. */
export default function TermsPage() {
  return (
    <div className="app-wrapper overflow-y-auto">
      <main className="mx-auto flex max-w-2xl flex-col gap-8 p-6 py-12">
        <header className="flex flex-col gap-2">
          <Link to="/" className="flex items-center gap-2 text-sm font-semibold">
            <span className="size-7 rounded-field bg-primary p-1">
              <img src="/icons/logo_dark.png" className="w-full" alt="" />
            </span>
            {t('terms.terms.octapConsole')}
          </Link>
          <h1 className="text-3xl font-bold">{t('terms.terms.octapTerms')}</h1>
          <p className="opacity-70">{t('terms.terms.theShortVersionOfHowResponsibility')}</p>
        </header>
        {SECTIONS().map((section) => (
          <section key={section.title} className="flex flex-col gap-2">
            <h2 className="text-lg font-semibold">{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph} className="leading-relaxed opacity-80">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}
