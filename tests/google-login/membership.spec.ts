import { expect, test, type Page } from '@playwright/test';
import { stubUnmockedCore, mockMe, startOnMenu } from './core';

/**
 * OCT-410: an Owner sets up levels from a template with a preview first, and changes a customer's
 * level; a Developer only looks; nothing about levels shows on customers while they are off.
 */

const ORG = 'org-1';
type Level = {
  id: string;
  name: string;
  target: number | null;
  multiplierBps: number;
  customers: number;
};
interface Settings {
  mode: 'OFF' | 'OCTAP' | 'OWN_CODE';
  rule: string | null;
  downgrade: string;
  levels: Level[];
}
interface Body {
  mode: Settings['mode'];
  rule: string | null;
  downgrade: string;
  levels: { id?: string; name: string; target?: number | null; multiplierBps?: number }[];
  removed?: { levelId: string; moveToLevelId?: string | null }[];
}

/** What the stand-in for Core holds, and what it was asked to save. */
interface Core {
  settings: Settings;
  memberLevel: {
    id: string;
    name: string;
    source: string;
    reachedAt: string | null;
    multiplierBps?: number;
  } | null;
  saves: Body[];
  memberSaves: Record<string, unknown>[];
  listQueries: string[];
  failLoad?: boolean;
  failSave?: { status: number; message: string; code?: string };
  failMember?: { status: number; message: string; code?: string };
  /** The license's features; none set is no license, which limits nothing. */
  features?: string[];
}

const on = (): Settings => ({
  mode: 'OCTAP',
  rule: 'POINTS_EARNED',
  downgrade: 'NEVER',
  levels: [
    { id: 's', name: 'Silver', target: 100, multiplierBps: 10_000, customers: 4 },
    { id: 'g', name: 'Gold', target: 500, multiplierBps: 10_000, customers: 2 },
  ],
});
const off = (): Settings => ({ mode: 'OFF', rule: null, downgrade: 'NEVER', levels: [] });
const newCore = (settings: Settings): Core => ({
  settings,
  memberLevel: null,
  saves: [],
  memberSaves: [],
  listQueries: [],
});

const templates = ['POINTS_EARNED', 'MONEY_SPENT', 'PURCHASE_COUNT', 'MANUAL'].map((rule) => ({
  rule,
  downgrade: 'NEVER',
  levels: [
    { name: 'Silver', target: rule === 'MANUAL' ? null : 1000, multiplierBps: 10_000 },
    { name: 'Gold', target: rule === 'MANUAL' ? null : 5000, multiplierBps: 10_000 },
  ],
}));

async function open(
  page: Page,
  persona: 'BUSINESS_OWNER' | 'BUSINESS_DEVELOPER',
  core: Core,
  link: 'Membership' | 'Members',
) {
  const identity = {
    user: {
      id: 'u1',
      email: 'someone@example.com',
      fullName: 'Someone',
      avatarUrl: null,
      systemRole: 'SYSTEM_USER',
    },
    organizations: [{ organizationId: ORG, name: 'Coffee shop', slug: 'coffee', persona }],
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  };
  await stubUnmockedCore(page);
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
    let options;
    window.google = { accounts: { id: {
      initialize(value) { options = value; },
      renderButton(element) {
        const button = document.createElement('button'); button.textContent = 'Continue with Google';
        button.onclick = () => options.callback({ credential: 'header.' + btoa(JSON.stringify({ nonce: options.nonce })) + '.signature' });
        element.append(button);
      },
      disableAutoSelect() {},
      prompt() {},
    } } };`,
    }),
  );
  await page.route('**/v1/console/auth/google', (route) => route.fulfill({ json: identity }));
  await mockMe(page, identity);
  await page.route('**/notifications/summary', (route) =>
    route.fulfill({ json: { unread: 0, openItems: { total: 0, byKind: {} } } }),
  );
  const base = `**/v1/console/organizations/${ORG}`;
  await page.route(base, (route) =>
    route.fulfill({
      json: {
        id: ORG,
        name: 'Coffee shop',
        slug: 'coffee',
        status: 'ACTIVE',
        persona,
        organizationType: null,
        legalName: null,
        taxId: null,
        representativeName: null,
        nationalIdLast4: null,
        voucherApprovalRequired: false,
      },
    }),
  );
  await page.route(`${base}/vouchers`, (route) => route.fulfill({ json: [] }));
  await page.route(`${base}/staff`, (route) => route.fulfill({ json: [] }));
  await page.route(`${base}/api-credentials`, (route) => route.fulfill({ json: [] }));

  await page.route(`${base}/license`, (route) =>
    route.fulfill({
      json: {
        organizationId: 'org-1',
        usage: null,
        license: core.features && {
          id: 'lic-1',
          organizationId: 'org-1',
          planId: 'starter',
          tier: 'STARTER',
          planName: 'Starter',
          entitlements: {
            features: core.features,
            limits: { transactionsMonthly: null, members: null, apiKeys: null, teamMembers: null },
          },
          source: 'PURCHASE',
          startsAt: '2026-12-01T00:00:00.000Z',
          endsAt: '2027-12-01T00:00:00.000Z',
          graceEndsAt: '2027-12-08T00:00:00.000Z',
          state: 'ACTIVE',
          daysLeft: 300,
        },
      },
    }),
  );
  await page.route(`${base}/membership`, (route) => {
    if (core.failLoad)
      return route.fulfill({ status: 403, json: { statusCode: 403, message: 'No access' } });
    if (route.request().method() === 'PUT') {
      const body: Body = route.request().postDataJSON();
      core.saves.push(body);
      if (core.failSave)
        return route.fulfill({
          status: core.failSave.status,
          json: {
            statusCode: core.failSave.status,
            message: core.failSave.message,
            code: core.failSave.code,
          },
        });
      core.settings = {
        ...body,
        levels: body.levels.map((level, i) => ({
          id: level.id ?? `new-${i}`,
          name: level.name,
          target: level.target ?? null,
          multiplierBps: level.multiplierBps ?? 10_000,
          customers: 0,
        })),
      };
    }
    return route.fulfill({ json: core.settings });
  });
  await page.route(`${base}/membership/templates`, (route) => route.fulfill({ json: templates }));
  await page.route(`${base}/membership/preview`, (route) => {
    const body: Body = route.request().postDataJSON();
    return route.fulfill({
      json: {
        levels: body.levels.map((level, i) => ({ name: level.name, customers: 10 + i })),
        withoutLevel: 7,
      },
    });
  });

  const member = () => ({
    id: 'm1',
    endUserId: 'e1',
    displayName: 'Lan Nguyen',
    email: 'lan@example.com',
    phoneNumber: null,
    status: 'ACTIVE',
    externalMemberId: null,
    metadata: null,
    joinedAt: '2026-01-01T00:00:00.000Z',
    level: core.settings.mode === 'OFF' ? null : core.memberLevel,
  });
  await page.route(`${base}/members?*`, (route) => {
    core.listQueries.push(new URL(route.request().url()).search);
    return route.fulfill({ json: { items: [member()], nextCursor: null } });
  });
  await page.route(`${base}/members/m1`, (route) =>
    route.fulfill({
      json: {
        ...member(),
        balance: {
          creditAccountId: null,
          confirmedBalance: 120,
          pendingEarn: 0,
          pendingRedemption: 0,
          lifetimeEarned: 120,
          lifetimeRedeemed: 0,
          stale: false,
        },
      },
    }),
  );
  await page.route(`${base}/members/m1/transactions?*`, (route) =>
    route.fulfill({ json: { items: [], nextCursor: null } }),
  );
  await page.route(`${base}/members/m1/vouchers`, (route) => route.fulfill({ json: [] }));
  const progress = () => ({
    mode: core.settings.mode,
    level: core.memberLevel,
    progress: {
      rule: 'POINTS_EARNED',
      total: 120,
      countedSince: null,
      next: { id: 'g', name: 'Gold', target: 500, remaining: 380, multiplierBps: 10_000 },
      nextDownCheckAt: null,
    },
  });
  await page.route(`${base}/members/m1/level`, (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON();
      core.memberSaves.push(body);
      if (core.failMember)
        return route.fulfill({
          status: core.failMember.status,
          json: {
            statusCode: core.failMember.status,
            message: core.failMember.message,
            code: core.failMember.code,
          },
        });
      const level = core.settings.levels.find((item) => item.id === body.levelId);
      core.memberLevel = level
        ? {
            id: level.id,
            name: level.name,
            source: 'MANUAL',
            reachedAt: null,
            multiplierBps: level.multiplierBps,
          }
        : null;
    }
    return route.fulfill({ json: progress() });
  });
  await page.route(`${base}/members/m1/level/manual`, (route) => {
    core.memberSaves.push({ handedBack: true });
    if (core.memberLevel) core.memberLevel = { ...core.memberLevel, source: 'AUTOMATIC' };
    return route.fulfill({ json: progress() });
  });
  await page.route(`${base}/members/m1/level/history?*`, (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 'c1',
            from: null,
            to: { id: 's', name: 'Silver' },
            cause: 'SET_BY_OWNER',
            actorType: 'USER',
            actorId: 'u1',
            reason: 'VIP guest',
            rule: null,
            createdAt: '2026-12-01T08:00:00.000Z',
          },
        ],
        nextCursor: null,
      },
    }),
  );

  // Members is on the Business menu; a Developer starts on theirs, which doesn't list it.
  await startOnMenu(page, 'business');
  await page.goto('/');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  if (link === 'Members') {
    await page.getByRole('link', { name: link, exact: true }).first().click();
    await expect(page.getByRole('heading', { name: link, level: 1 })).toBeVisible();
    return;
  }
  // Membership is a settings page: Settings in the sidebar, then its tab.
  await page.getByRole('link', { name: 'Settings', exact: true }).first().click();
  await page
    .getByRole('navigation', { name: 'Settings' })
    .getByRole('link', { name: 'Membership' })
    .click();
  await expect(page.getByRole('heading', { name: 'Membership', level: 2 })).toBeVisible();
}

test('an Owner goes from no levels to working rules, with a preview first', async ({ page }) => {
  const core = newCore(off());
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  await page.getByRole('radio', { name: /OctaP runs the levels/ }).check();
  await page.getByRole('button', { name: /Points earned/ }).click();
  await page.getByRole('textbox', { name: 'Target of Gold' }).fill('2.000');
  await page.getByRole('button', { name: 'Review and save' }).click();

  const dialog = page.getByRole('dialog', { name: 'Review your levels' });
  await expect(dialog.getByRole('row', { name: 'Silver 10' })).toBeVisible();
  await expect(dialog.getByRole('row', { name: 'Gold 11' })).toBeVisible();
  await expect(dialog.getByRole('row', { name: 'No level 7' })).toBeVisible();
  expect(core.saves).toHaveLength(0);

  await dialog.getByRole('button', { name: 'Save and turn on' }).click();
  await expect(dialog).toBeHidden();
  expect(core.saves).toEqual([
    {
      mode: 'OCTAP',
      rule: 'POINTS_EARNED',
      downgrade: 'NEVER',
      levels: [
        { name: 'Silver', target: 1000, multiplierBps: 10_000 },
        { name: 'Gold', target: 2000, multiplierBps: 10_000 },
      ],
      removed: [],
    },
  ]);
  await expect(page.getByRole('button', { name: 'Review and save' })).toBeDisabled();
});

test('missing and out-of-order targets are refused with a message', async ({ page }) => {
  const core = newCore(on());
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  const gold = page.getByRole('textbox', { name: 'Target of Gold' });
  await gold.fill('50');
  await page.getByRole('button', { name: 'Review and save' }).click();
  await expect(page.getByText('Must be more than Silver (100).')).toBeVisible();
  await gold.fill('');
  await expect(page.getByText('Add a target.')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Review your levels' })).toHaveCount(0);
  expect(core.saves).toHaveLength(0);
});

test('removing a level customers have asks which level they get', async ({ page }) => {
  const core = newCore(on());
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  await page.getByRole('button', { name: 'Remove Gold' }).click();
  await page.getByRole('button', { name: 'Review and save' }).click();
  const dialog = page.getByRole('dialog', { name: 'Review your levels' });
  await expect(dialog.getByText(/2 customers have Gold/)).toBeVisible();
  const save = dialog.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toBeDisabled();
  await dialog.getByRole('combobox').selectOption({ label: 'Silver' });
  await save.click();
  await expect(dialog).toBeHidden();
  expect(core.saves[0].removed).toEqual([{ levelId: 'g', moveToLevelId: 's' }]);
});

test('turning levels off keeps them, and a refused save shows why', async ({ page }) => {
  const core = newCore(on());
  core.failSave = { status: 409, message: 'The levels have changed; reload them and try again' };
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  const turnOff = async () => {
    await page.getByRole('radio', { name: /^Off/ }).check();
    await page.getByRole('button', { name: 'Review and save' }).click();
    await page
      .getByRole('dialog', { name: 'Turn levels off?' })
      .getByRole('button', { name: 'Turn off' })
      .click();
  };
  await turnOff();
  await expect(
    page.getByText('The levels have changed; reload them and try again').first(),
  ).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Turn levels off?' })).toHaveCount(0);
  // The button ignores a repeat click for 400 ms.
  await page.waitForTimeout(500);
  core.failSave = undefined;
  await turnOff();
  await expect(page.getByText('Your 2 levels are kept: Silver, Gold.')).toBeVisible();
  expect(core.saves[1].levels.map((level) => level.id)).toEqual(['s', 'g']);
});

test('a Developer sees the levels and cannot change them', async ({ page }) => {
  const core = newCore(on());
  core.memberLevel = { id: 's', name: 'Silver', source: 'AUTOMATIC', reachedAt: null };
  await open(page, 'BUSINESS_DEVELOPER', core, 'Membership');
  await expect(page.getByRole('textbox', { name: 'Name of level 2' })).toHaveValue('Gold');
  await expect(page.getByRole('textbox', { name: 'Name of level 2' })).not.toBeEditable();
  await expect(page.getByRole('radio', { name: /^Off/ })).toBeDisabled();
  for (const name of ['Review and save', 'Add level', 'Remove Gold', 'Move Gold lower'])
    await expect(page.getByRole('button', { name })).toHaveCount(0);

  await page.getByRole('link', { name: 'Members', exact: true }).first().click();
  await page.getByText('Lan Nguyen').first().click();
  await expect(page.getByText('380 more points for Gold')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change level' })).toHaveCount(0);
});

test('an Owner filters customers by level, changes one, sees why, and hands it back', async ({
  page,
}) => {
  const core = newCore(on());
  await open(page, 'BUSINESS_OWNER', core, 'Members');
  await expect(page.getByRole('columnheader', { name: /Level/ })).toBeVisible();
  await page.getByRole('combobox', { name: 'Level' }).selectOption({ label: 'Gold' });
  await expect.poll(() => core.listQueries.at(-1)).toContain('levelId=g');

  await page.getByText('Lan Nguyen').first().click();
  await page.getByRole('button', { name: 'Change level' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change level' });
  // Not set by hand yet: nothing to hand back. A reason is required before saving.
  await expect(dialog.getByRole('button', { name: 'Let the rules decide' })).toHaveCount(0);
  await dialog.getByRole('combobox').selectOption({ label: 'Silver' });
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
  await dialog.getByRole('textbox').fill('   ');
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
  await dialog.getByRole('textbox').fill('VIP guest');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Set by hand', { exact: true })).toBeVisible();
  expect(core.memberSaves).toEqual([{ levelId: 's', reason: 'VIP guest' }]);

  await page.getByRole('button', { name: 'Level history' }).click();
  await expect(page.getByText('Set by hand: VIP guest')).toBeVisible();
  await expect(page.getByText('No level → Silver')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Change level' }).click();
  await page.getByRole('button', { name: 'Let the rules decide' }).click();
  await expect(page.getByText('Set by hand', { exact: true })).toHaveCount(0);
  expect(core.memberSaves.at(-1)).toEqual({ handedBack: true });
});

test('with your own code the console shows a level and cannot change it', async ({ page }) => {
  const core = newCore({ ...on(), mode: 'OWN_CODE', rule: null });
  core.memberLevel = { id: 'g', name: 'Gold', source: 'OWN_CODE', reachedAt: null };
  await open(page, 'BUSINESS_OWNER', core, 'Members');
  await expect(page.getByRole('cell', { name: 'Gold' })).toBeVisible();
  await page.getByText('Lan Nguyen').first().click();
  await expect(page.getByRole('button', { name: 'Level history' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change level' })).toHaveCount(0);
});

test('nothing about levels shows on customers while they are off', async ({ page }) => {
  const core = newCore({ ...on(), mode: 'OFF' });
  core.memberLevel = { id: 'g', name: 'Gold', source: 'AUTOMATIC', reachedAt: null };
  await open(page, 'BUSINESS_OWNER', core, 'Members');
  await expect(page.getByText('Lan Nguyen').first()).toBeVisible();
  await expect(page.getByRole('columnheader', { name: /Level/ })).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Level' })).toHaveCount(0);
  await page.getByText('Lan Nguyen').first().click();
  await expect(page.getByText(/ledger account/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Level history' })).toHaveCount(0);
});

test('an Owner gives a level extra points, and a wrong amount is refused (OCT-413)', async ({
  page,
}) => {
  const core = newCore(on());
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  await expect(page.getByText(/come out of your issuance budget/)).toBeVisible();
  const gold = page.getByRole('textbox', { name: 'Extra points of Gold' });
  await gold.fill('20');
  await page.getByRole('button', { name: 'Review and save' }).click();
  await expect(page.getByText('Extra points go from 1x to 10x, such as 1.5.')).toBeVisible();
  await gold.fill('1.5');
  // The button ignores a second click within 400 ms, as a double-click guard; a person is slower.
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Review and save' }).click();
  await page
    .getByRole('dialog', { name: 'Review your levels' })
    .getByRole('button', { name: /Save/ })
    .click();
  expect(core.saves.at(-1)?.levels.map((level) => level.multiplierBps)).toEqual([10_000, 15_000]);
  await expect(gold).toHaveValue('1.5');
});

test('a plan without membership levels says so on the page and in the dialog', async ({ page }) => {
  const refusal = {
    status: 402,
    message:
      "The Starter license doesn't include membership.levels. Upgrade the license to use it.",
    code: 'LICENSE_FEATURE_NOT_INCLUDED',
  };
  const core = newCore(on());
  core.failSave = refusal;
  core.failMember = refusal;
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  const message = /Your plan doesn't include membership levels/;
  await page.getByRole('textbox', { name: 'Target of Gold' }).fill('600');
  await page.getByRole('button', { name: 'Review and save' }).click();
  await page
    .getByRole('dialog', { name: 'Review your levels' })
    .getByRole('button', { name: 'Save' })
    .click();
  await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
  // The levels stay readable.
  await expect(page.getByRole('textbox', { name: 'Name of level 2' })).toHaveValue('Gold');

  // The refused edit is still unsaved, so leaving asks first.
  await page.getByRole('link', { name: 'Members', exact: true }).first().click();
  await page
    .getByRole('alertdialog', { name: 'Leave without saving?' })
    .getByRole('button', { name: 'Leave' })
    .click();
  await page.getByText('Lan Nguyen').first().click();
  await page.getByRole('button', { name: 'Change level' }).click();
  const dialog = page.getByRole('dialog', { name: 'Change level' });
  await dialog.getByRole('combobox').selectOption({ label: 'Gold' });
  await dialog.getByRole('textbox').fill('VIP guest');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByRole('alert').filter({ hasText: message })).toBeVisible();
  // Closed and opened again, it starts clean.
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Change level' }).click();
  await expect(dialog.getByRole('alert')).toHaveCount(0);
});

test('a plan without membership levels says so up front, and locks saving and changing a level', async ({
  page,
}) => {
  const core = newCore(on());
  core.features = ['webhooks'];
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  await expect(
    page.getByRole('note').filter({ hasText: /earns get no extra points/ }),
  ).toBeVisible();
  // The levels stay readable, and Save says why it is locked.
  await expect(page.getByRole('textbox', { name: 'Name of level 2' })).toHaveValue('Gold');
  await expect(page.getByRole('button', { name: 'Review and save' })).toHaveCount(0);
  await expect(page.getByText('Review and save')).toBeVisible();

  await page.getByRole('link', { name: 'Members', exact: true }).first().click();
  await page.getByText('Lan Nguyen').first().click();
  await expect(page.getByRole('button', { name: 'Change level' })).toHaveCount(0);
  await expect(page.getByText('Change level')).toHaveCount(1);
  expect(core.saves).toHaveLength(0);
});

test('a failed load can be tried again', async ({ page }) => {
  const core = newCore(on());
  core.failLoad = true;
  await open(page, 'BUSINESS_OWNER', core, 'Membership');
  await expect(page.getByText("Couldn't load this data")).toBeVisible();
  core.failLoad = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('textbox', { name: 'Name of level 1' })).toHaveValue('Silver');
});
