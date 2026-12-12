import { t } from '@octap/shared/i18n';
/**
 * Questions to start a chat from, in the words of someone running a business rather than in metrics or
 * chart names: the assistant works out what to read and how to show it. Only questions its tools can
 * answer. Built when asked for, in the page's language.
 */
const OWNER = () => [
  t('assistant.starters.whatChangedThisWeek'),
  t('assistant.starters.arePeopleUsingTheirPoints'),
  t('assistant.starters.whoAreMyBestCustomers'),
  t('assistant.starters.whatShouldILookAtFirst'),
];

const DEVELOPER = () => [
  t('assistant.starters.isTheIntegrationHealthy'),
  t('assistant.starters.howDoISendMyFirst'),
  t('assistant.starters.whatWentWrongInTheLast'),
  t('assistant.starters.areMyWebhooksDelivering'),
];

/**
 * The Campaigns page's "Suggest with Assistant" (W-9). It ends in a draft: the assistant prepares the
 * campaign for the user to confirm, and only the Owner runs it.
 */
export const CAMPAIGN_SUGGESTION = () => t('assistant.starters.suggestACampaignFromHowMy');

/** By page, for both roles: what someone looking at it would wonder. */
const BY_PAGE = (): Record<string, readonly string[]> => ({
  insights: [
    t('assistant.starters.isThisGoodOrBad'),
    t('assistant.starters.whatStandsOutHere'),
    t('assistant.starters.arePeopleUsingTheirPoints'),
  ],
  vouchers: [
    t('assistant.starters.whichVouchersDoPeopleLike'),
    t('assistant.starters.whichVouchersDoesNobodyUse'),
    t('assistant.starters.whichVouchersCloseSoon'),
  ],
  campaigns: [
    CAMPAIGN_SUGGESTION(),
    t('assistant.starters.whichCampaignsAreRunningNow'),
    t('assistant.starters.didPointsGoUpDuringMy'),
  ],
  members: [
    t('assistant.starters.whoAreMyBestCustomers'),
    t('assistant.starters.whoHasPointsButNeverUsed'),
    t('assistant.starters.whoStoppedComingBack'),
  ],
  transactions: [
    t('assistant.starters.whatHappenedHereLately'),
    t('assistant.starters.whichDaysWereBusiest'),
    t('assistant.starters.didAnythingFail'),
  ],
  'api-keys': [
    t('assistant.starters.areAnyOfMyKeysUnused'),
    t('assistant.starters.whichKeyMakesTheMostCalls'),
  ],
  webhooks: [
    t('assistant.starters.areMyWebhooksDelivering'),
    t('assistant.starters.whyAreDeliveriesFailing'),
  ],
  'request-log': [
    t('assistant.starters.whyDidThisCallFail'),
    t('assistant.starters.whichCallsFailMostOften'),
    t('assistant.starters.howDoISendMyFirst'),
  ],
});

/** For the page a chat is started on; for the role where the page has none of its own. */
export function startersFor(page: string | null, owner: boolean): readonly string[] {
  if (page !== null && Object.hasOwn(BY_PAGE(), page)) return BY_PAGE()[page];
  return owner ? OWNER() : DEVELOPER();
}
