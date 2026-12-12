import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import {
  activityParams,
  durationLabel,
  failureRate,
  fillDays,
  NO_ACTIVITY_FILTERS,
  outcomeTone,
  rangeTooLong,
  summaryParams,
} from '../src/app/mcp-apps/domain/activity.ts';
import {
  effectiveAccess,
  personAccessChangeSummary,
  personAccessLabel,
  personLabel,
  settingsChangeSummary,
  yourAccessNotice,
  type McpPerson,
} from '../src/app/mcp-apps/domain/connections.ts';
import {
  MCP_URL,
  MCP_PROMPTS,
  promptAudience,
  promptsFor,
  SETUP_APPS,
} from '../src/app/mcp-apps/domain/setup.ts';

describe('MCP activity', () => {
  it('asks Core for whole UTC days, the last one included, and only the filters set', () => {
    assert.deepEqual(activityParams(NO_ACTIVITY_FILTERS), {});
    assert.deepEqual(
      activityParams({
        ...NO_ACTIVITY_FILTERS,
        from: '2026-12-01',
        to: '2026-12-02',
        outcome: 'ERROR',
        tool: 'get_member',
      }),
      {
        from: '2026-12-01T00:00:00.000Z',
        to: '2026-12-03T00:00:00.000Z',
        tool: 'get_member',
        outcome: 'ERROR',
      },
    );
    assert.deepEqual(summaryParams({ from: '', to: '2026-12-02' }), {
      to: '2026-12-03T00:00:00.000Z',
    });
  });

  it('knows when the summary range is over 92 days', () => {
    const now = Date.parse('2026-12-10T00:00:00Z');
    assert.equal(rangeTooLong({ from: '', to: '' }, now), false);
    assert.equal(rangeTooLong({ from: '2026-09-10', to: '' }, now), false);
    assert.equal(rangeTooLong({ from: '2026-01-01', to: '2026-06-01' }, now), true);
  });

  it('fills the days with no calls, so the chart has every day', () => {
    const days = fillDays(
      [{ day: '2026-12-02', total: 3, success: 1, denied: 1, error: 1 }],
      '2026-12-01T00:00:00.000Z',
      '2026-12-04T00:00:00.000Z',
    );
    assert.deepEqual(
      days.map((d) => [d.day, d.total]),
      [
        ['2026-12-01', 0],
        ['2026-12-02', 3],
        ['2026-12-03', 0],
      ],
    );
  });

  it('counts refused and failed calls as failures, and makes them stand out', () => {
    assert.equal(failureRate({ total: 0, success: 0, denied: 0, error: 0 }), 0);
    assert.equal(failureRate({ total: 4, success: 2, denied: 1, error: 1 }), 0.5);
    assert.equal(outcomeTone('SUCCESS'), 'badge-ghost');
    assert.equal(outcomeTone('DENIED'), 'badge-warning');
    assert.equal(outcomeTone('ERROR'), 'badge-error');
    assert.equal(durationLabel(120), '120 ms');
    assert.equal(durationLabel(2400), '2.4 s');
  });
});

describe('MCP settings and team', () => {
  it('says what turning a setting off does, and asks nothing for turning one on', () => {
    assert.match(settingsChangeSummary({ enabled: false })!, /signed out now/);
    assert.match(settingsChangeSummary({ writesEnabled: false })!, /read-only/);
    assert.equal(settingsChangeSummary({ enabled: true }), null);
    assert.equal(settingsChangeSummary({ writesEnabled: true }), null);
  });

  it('names a removed user', () => {
    assert.equal(personLabel({ user: { id: 'u', label: 'Lan' } }), 'Lan');
    assert.equal(personLabel({ user: { id: 'u', label: null } }), 'A removed user');
  });
});

describe('MCP setup', () => {
  it('gives every app the hosted server, ready to copy, and Claude Code the plugin', () => {
    for (const app of SETUP_APPS.filter((app) => app.id !== 'claude-code'))
      assert.ok(app.snippet.code.includes(MCP_URL), app.name);
    const claudeCode = SETUP_APPS.find((app) => app.id === 'claude-code')!;
    assert.deepEqual(claudeCode.snippet.code.split('\n'), [
      '/plugin marketplace add OctaPointees/octap-claude-plugin',
      '/plugin install octap@octap',
    ]);
    const cursor = SETUP_APPS.find((app) => app.id === 'cursor')!;
    assert.deepEqual(JSON.parse(cursor.snippet.code), { mcpServers: { octap: { url: MCP_URL } } });
    const vscode = SETUP_APPS.find((app) => app.id === 'vscode')!;
    assert.deepEqual(JSON.parse(vscode.snippet.code), {
      servers: { octap: { type: 'http', url: MCP_URL } },
    });
  });

  it("lists @octap/mcp's prompts, for each persona as personas.ts offers them", () => {
    // `PERSONA_PROMPTS` of `@octap/mcp` (ts-sdks/packages/mcp/src/personas.ts in octap-core).
    // Change both together: a prompt missing here is one the page never tells people about.
    const DEVELOPER = [
      'find_customer',
      'check_member_transactions',
      'summarize_member',
      'review_api_keys',
      'check_webhooks',
      'program_summary',
      'weekly_report',
      'debug_integration',
      'integrate_sdk',
      'draft_voucher',
    ];
    const OWNER_ONLY = [
      'win_back_members',
      'review_pending_vouchers',
      'check_budget',
      'review_console_access',
      'decide_pending_vouchers',
    ];
    assert.deepEqual(
      promptsFor(false)
        .map((p) => p.name)
        .sort(),
      [...DEVELOPER].sort(),
    );
    assert.deepEqual(
      promptsFor(true)
        .map((p) => p.name)
        .sort(),
      [...DEVELOPER, ...OWNER_ONLY].sort(),
    );
    for (const prompt of MCP_PROMPTS) assert.ok(prompt.description, prompt.name);
  });

  it('shows a Business Developer only the prompts they can run', () => {
    const developer = promptsFor(false).map((p) => p.name);
    assert.ok(!developer.includes('check_budget'));
    assert.ok(developer.includes('find_customer'));
    assert.equal(promptsFor(true).length, 15);
    assert.equal(
      promptAudience({ ownerOnly: true, needsChanges: true }),
      'Owner, with changes allowed',
    );
    assert.equal(promptAudience({ ownerOnly: false, needsChanges: false }), 'Everyone');
  });
});

describe("a person's own MCP access", () => {
  const person = (connections: number): McpPerson => ({
    user: { id: 'u', label: 'Lan' },
    persona: 'BUSINESS_DEVELOPER',
    access: 'ALLOWED',
    connections,
  });

  it('applies the stricter of the organization and the person, as Core does', () => {
    const on = { enabled: true, writesEnabled: true };
    assert.equal(effectiveAccess(on, 'ALLOWED'), 'Can make changes');
    assert.equal(effectiveAccess(on, 'READ_ONLY'), 'Read only');
    assert.equal(effectiveAccess(on, 'BLOCKED'), 'No MCP');
    assert.equal(effectiveAccess({ enabled: true, writesEnabled: false }, 'ALLOWED'), 'Read only');
    assert.equal(effectiveAccess({ enabled: false, writesEnabled: true }, 'ALLOWED'), 'No MCP');
    assert.equal(effectiveAccess(undefined, 'ALLOWED'), 'No MCP');
  });

  it('asks before blocking or making read only, saying what happens, and not before allowing', () => {
    assert.match(
      personAccessChangeSummary(person(2), 'BLOCKED')!,
      /^Their 2 open connections are signed out now/,
    );
    assert.match(
      personAccessChangeSummary(person(1), 'BLOCKED')!,
      /^Their 1 open connection is signed out now/,
    );
    assert.match(personAccessChangeSummary(person(0), 'BLOCKED')!, /^They can't sign an AI app in/);
    assert.match(personAccessChangeSummary(person(0), 'BLOCKED')!, /keep using the dashboard/);
    assert.match(personAccessChangeSummary(person(1), 'READ_ONLY')!, /no longer make changes/);
    assert.equal(personAccessChangeSummary(person(1), 'ALLOWED'), null);
  });

  it('labels the access and tells a blocked or read-only person why', () => {
    assert.equal(personAccessLabel('READ_ONLY'), 'Read only');
    assert.match(yourAccessNotice('BLOCKED')!, /blocked you from using MCP/);
    assert.match(yourAccessNotice('READ_ONLY')!, /read only/);
    assert.equal(yourAccessNotice('ALLOWED'), null);
    assert.equal(yourAccessNotice(undefined), null);
  });
});
