/**
 * Questions to ask next when the assistant suggested none itself, so an answer never ends in a dead
 * end. Picked by what it read for the answer, and only ones its tools can answer. No imports, so
 * `node --test` can check it.
 */
const PROGRAM = [
  'What changed compared with before?',
  'Who is behind this?',
  'What should I look at first?',
];
const MEMBERS = [
  'Who has points but never used them?',
  'Who stopped coming back?',
  'Who are my best customers?',
];
const VOUCHERS = [
  'Which vouchers does nobody use?',
  'Which vouchers close soon?',
  'Which vouchers do people like?',
];
const INTEGRATION = [
  'Is anything else failing?',
  'Are my webhooks delivering?',
  'Which API key makes the most calls?',
];
/** For an answer that read nothing, and to fill up with. */
const ANY = [
  'What changed this week?',
  'Are people using their points?',
  'What should I look at first?',
];

/** What a tool reads, by a part of its name. The first that fits counts. */
const TOPICS: readonly [RegExp, readonly string[]][] = [
  [/member|customer/, MEMBERS],
  [/voucher|campaign/, VOUCHERS],
  [/webhook|api_|request_log/, INTEGRATION],
  [/program|transaction|budget/, PROGRAM],
];

const COUNT = 3;

const plain = (text: string) => text.trim().toLowerCase();

/** Up to three questions for an answer that read with `tools`, none of which were `asked` already. */
export function fallbackFollowUps(tools: readonly string[], asked: readonly string[]): string[] {
  const done = new Set(asked.map(plain));
  const topics = tools.flatMap((tool) => TOPICS.find(([pattern]) => pattern.test(tool))?.[1] ?? []);
  const all = [...new Set([...topics, ...ANY])];
  const fresh = all.filter((question) => !done.has(plain(question)));
  // Asked them all: offered again rather than none.
  return (fresh.length > 0 ? fresh : all).slice(0, COUNT);
}
