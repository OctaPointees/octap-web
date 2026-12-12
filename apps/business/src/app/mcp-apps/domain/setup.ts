import { t } from '@octap/shared/i18n';
/**
 * Setting up an AI app with OctaP's MCP server (OCT-438): the steps for each app, with what to copy.
 * Kept in step with docs.octap.biz, "Use OctaP with Claude". Plain data, for `node --test`.
 */

/** OctaP's hosted MCP server. */
export const MCP_URL = 'https://mcp.octap.biz/mcp';

export interface SetupApp {
  id: 'claude-code' | 'claude-ai' | 'cursor' | 'vscode';
  name: string;
  /** What to do, in order. The snippet goes where a step says to paste or run it. */
  steps: string[];
  snippet: { label: string; code: string };
  /** How the app shows OctaP's prompts as commands. */
  commands: string;
}

export const SETUP_APPS: SetupApp[] = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    get steps() {
      return [
        t('mcp-apps.setup.ccStep1'),
        t('mcp-apps.setup.ccStep2'),
        t('mcp-apps.setup.ccStep3'),
        t('mcp-apps.setup.ccStep4'),
      ];
    },
    snippet: {
      label: 'Claude Code',
      code: '/plugin marketplace add OctaPointees/octap-claude-plugin\n/plugin install octap@octap',
    },
    get commands() {
      return t('mcp-apps.setup.ccCommands');
    },
  },
  {
    id: 'claude-ai',
    get name() {
      return t('mcp-apps.setup.claudeApp');
    },
    get steps() {
      return [
        t('mcp-apps.setup.caStep1'),
        t('mcp-apps.setup.caStep2'),
        t('mcp-apps.setup.caStep3'),
        t('mcp-apps.setup.caStep4'),
      ];
    },
    snippet: {
      get label() {
        return t('mcp-apps.setup.connectorUrl');
      },
      code: MCP_URL,
    },
    get commands() {
      return t('mcp-apps.setup.caCommands');
    },
  },
  {
    id: 'cursor',
    name: 'Cursor',
    get steps() {
      return [
        t('mcp-apps.setup.cuStep1'),
        t('mcp-apps.setup.cuStep2'),
        t('mcp-apps.setup.cuStep3'),
      ];
    },
    snippet: {
      label: 'mcp.json',
      code: JSON.stringify({ mcpServers: { octap: { url: MCP_URL } } }, null, 2),
    },
    get commands() {
      return t('mcp-apps.setup.cuCommands');
    },
  },
  {
    id: 'vscode',
    name: 'VS Code',
    get steps() {
      return [
        t('mcp-apps.setup.vsStep1'),
        t('mcp-apps.setup.vsStep2'),
        t('mcp-apps.setup.vsStep3'),
      ];
    },
    snippet: {
      label: '.vscode/mcp.json',
      code: JSON.stringify({ servers: { octap: { type: 'http', url: MCP_URL } } }, null, 2),
    },
    get commands() {
      return t('mcp-apps.setup.vsCommands');
    },
  },
];

/** Who may run a prompt, and whether it needs the connection to allow changes. */
export interface McpPrompt {
  name: string;
  ownerOnly: boolean;
  needsChanges: boolean;
  description: string;
}

/**
 * OctaP's prompts, which most apps show as slash commands: `@octap/mcp`'s `PERSONA_PROMPTS`
 * (`personas.ts`). `tests/mcp-controls.test.ts` pins the names to that list.
 */
export const MCP_PROMPTS: McpPrompt[] = [
  {
    name: 'find_customer',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.findCustomer');
    },
  },
  {
    name: 'summarize_member',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.summarizeMember');
    },
  },
  {
    name: 'check_member_transactions',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.checkMemberTransactions');
    },
  },
  {
    name: 'program_summary',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.programSummary');
    },
  },
  {
    name: 'weekly_report',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.weeklyReport');
    },
  },
  {
    name: 'draft_voucher',
    ownerOnly: false,
    needsChanges: true,
    get description() {
      return t('mcp-apps.setup.prompts.draftVoucher');
    },
  },
  {
    name: 'review_api_keys',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.reviewApiKeys');
    },
  },
  {
    name: 'check_webhooks',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.checkWebhooks');
    },
  },
  {
    name: 'debug_integration',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.debugIntegration');
    },
  },
  {
    name: 'integrate_sdk',
    ownerOnly: false,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.integrateSdk');
    },
  },
  {
    name: 'win_back_members',
    ownerOnly: true,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.winBackMembers');
    },
  },
  {
    name: 'review_pending_vouchers',
    ownerOnly: true,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.reviewPendingVouchers');
    },
  },
  {
    name: 'decide_pending_vouchers',
    ownerOnly: true,
    needsChanges: true,
    get description() {
      return t('mcp-apps.setup.prompts.decidePendingVouchers');
    },
  },
  {
    name: 'check_budget',
    ownerOnly: true,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.checkBudget');
    },
  },
  {
    name: 'review_console_access',
    ownerOnly: true,
    needsChanges: false,
    get description() {
      return t('mcp-apps.setup.prompts.reviewConsoleAccess');
    },
  },
];

/** The prompts a person sees: an Owner all of them, a Business Developer the rest. */
export const promptsFor = (owner: boolean) =>
  MCP_PROMPTS.filter((prompt) => owner || !prompt.ownerOnly);

/** Who may use a prompt, in words. */
export const promptAudience = (prompt: Pick<McpPrompt, 'ownerOnly' | 'needsChanges'>) =>
  prompt.ownerOnly
    ? prompt.needsChanges
      ? t('mcp-apps.setup.ownerWithChanges')
      : t('mcp-apps.setup.owner')
    : prompt.needsChanges
      ? t('mcp-apps.setup.everyoneWithChanges')
      : t('mcp-apps.setup.everyone');
