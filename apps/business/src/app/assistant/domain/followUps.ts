import { t } from '@octap/shared/i18n';
/**
 * Questions to ask next when the assistant suggested none itself, so an answer never ends in a dead
 * end. Picked by what it read for the answer, and only ones its tools can answer. No imports, so
 * `node --test` can check it.
 */
const PROGRAM = () => [
  t('assistant.followUps.whatChangedComparedWithBefore'),
  t('assistant.followUps.whoIsBehindThis'),
  t('assistant.followUps.whatShouldILookAtFirst'),
];
const MEMBERS = () => [
  t('assistant.followUps.whoHasPointsButNeverUsed'),
  t('assistant.followUps.whoStoppedComingBack'),
  t('assistant.followUps.whoAreMyBestCustomers'),
];
const VOUCHERS = () => [
  t('assistant.followUps.whichVouchersDoesNobodyUse'),
  t('assistant.followUps.whichVouchersCloseSoon'),
  t('assistant.followUps.whichVouchersDoPeopleLike'),
];
const INTEGRATION = () => [
  t('assistant.followUps.isAnythingElseFailing'),
  t('assistant.followUps.areMyWebhooksDelivering'),
  t('assistant.followUps.whichApiKeyMakesTheMost'),
];
/** For an answer that read nothing, and to fill up with. */
const ANY = () => [
  t('assistant.followUps.whatChangedThisWeek'),
  t('assistant.followUps.arePeopleUsingTheirPoints'),
  t('assistant.followUps.whatShouldILookAtFirst'),
];

/** What a tool reads, by a part of its name. The first that fits counts. */
const TOPICS = (): readonly [RegExp, readonly string[]][] => [
  [/member|customer/, MEMBERS()],
  [/voucher|campaign/, VOUCHERS()],
  [/webhook|api_|request_log/, INTEGRATION()],
  [/program|transaction|budget/, PROGRAM()],
];

const COUNT = 3;

const plain = (text: string) => text.trim().toLowerCase();

/** Up to three questions for an answer that read with `tools`, none of which were `asked` already. */
export function fallbackFollowUps(tools: readonly string[], asked: readonly string[]): string[] {
  const done = new Set(asked.map(plain));
  const topics = tools.flatMap(
    (tool) => TOPICS().find(([pattern]) => pattern.test(tool))?.[1] ?? [],
  );
  const all = [...new Set([...topics, ...ANY()])];
  const fresh = all.filter((question) => !done.has(plain(question)));
  // Asked them all: offered again rather than none.
  return (fresh.length > 0 ? fresh : all).slice(0, COUNT);
}
