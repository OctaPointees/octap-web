/**
 * Questions to start a chat from, in the words of someone running a business rather than in metrics or
 * chart names: the assistant works out what to read and how to show it. Only questions its tools can
 * answer. No imports, so `node --test` can check them.
 */
const OWNER = [
  'What changed this week?',
  'Are people using their points?',
  'Who are my best customers?',
  'What should I look at first?',
];

const DEVELOPER = [
  'Is the integration healthy?',
  'How do I send my first earn?',
  'What went wrong in the last day?',
  'Are my webhooks delivering?',
];

/**
 * The Campaigns page's "Suggest with Assistant" (W-9). It ends in a draft: the assistant prepares the
 * campaign for the user to confirm, and only the Owner runs it.
 */
export const CAMPAIGN_SUGGESTION =
  'Suggest a campaign from how my members earned and spent lately: when to run it, how big an earn boost, and which vouchers to add. Prepare it as a draft.';

/** By page, for both roles: what someone looking at it would wonder. */
const BY_PAGE: Record<string, readonly string[]> = {
  insights: ['Is this good or bad?', 'What stands out here?', 'Are people using their points?'],
  vouchers: [
    'Which vouchers do people like?',
    'Which vouchers does nobody use?',
    'Which vouchers close soon?',
  ],
  campaigns: [
    CAMPAIGN_SUGGESTION,
    'Which campaigns are running now?',
    'Did points go up during my campaigns?',
  ],
  members: [
    'Who are my best customers?',
    'Who has points but never used them?',
    'Who stopped coming back?',
  ],
  transactions: ['What happened here lately?', 'Which days were busiest?', 'Did anything fail?'],
  'api-keys': ['Are any of my keys unused?', 'Which key makes the most calls?'],
  webhooks: ['Are my webhooks delivering?', 'Why are deliveries failing?'],
  'request-log': [
    'Why did this call fail?',
    'Which calls fail most often?',
    'How do I send my first earn?',
  ],
};

/** For the page a chat is started on; for the role where the page has none of its own. */
export function startersFor(page: string | null, owner: boolean): readonly string[] {
  if (page !== null && Object.hasOwn(BY_PAGE, page)) return BY_PAGE[page];
  return owner ? OWNER : DEVELOPER;
}
