import { Link } from 'react-router';

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: 'Who does what',
    body: [
      'Your business issues the points and vouchers in your loyalty program to your own customers. You decide the rules, and you are responsible for honouring them.',
      'OctaP provides the technology that records them. OctaP is not a party to the promise between your business and your customers.',
    ],
  },
  {
    title: 'What OctaP is responsible for',
    body: [
      'Recording each instruction your business sends exactly as it was sent: points earned, spent, taken back and vouchers given or used.',
      'Keeping the keys that sign those records secure.',
      'Protecting the personal data it processes on your behalf, and using it only to run your program.',
    ],
  },
  {
    title: 'Points and vouchers',
    body: [
      'Points and vouchers have no cash value. They cannot be exchanged for money or moved between businesses.',
    ],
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
            OctaP Console
          </Link>
          <h1 className="text-3xl font-bold">OctaP Terms</h1>
          <p className="opacity-70">
            The short version of how responsibility is shared between your business and OctaP.
          </p>
        </header>
        {SECTIONS.map((section) => (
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
