/**
 * Setting up an AI app with OctaP's MCP server (OCT-438): the steps for each app, with what to copy.
 * Kept in step with docs.octap.biz, "Use OctaP with Claude". No imports, for `node --test`.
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
    steps: [
      'In Claude Code, run these two commands. Choose Install for you, then restart Claude Code.',
      'Run /mcp, choose plugin:octap:octap, then Authenticate.',
      'Sign in with Google and pick the organization. Tick Also allow it to make changes if Claude may prepare changes.',
      'Run /octap:connect-check to check it. If you added OctaP before with claude mcp add, remove it with claude mcp remove octap, or every tool shows twice.',
    ],
    snippet: {
      label: 'Claude Code',
      code: '/plugin marketplace add OctaPointees/octap-claude-plugin\n/plugin install octap@octap',
    },
    commands:
      'Type /octap: for the plugin commands: connect-check, vouchers, owner-report and debug-integration.',
  },
  {
    id: 'claude-ai',
    name: 'Claude app (web and desktop)',
    steps: [
      'Open Settings → Connectors and choose Add custom connector. On a Team or Enterprise Claude plan, an admin may need to allow custom connectors first.',
      'Name it OctaP, paste this URL and choose Add.',
      'Choose Connect, sign in with Google and pick the organization. Tick Also allow it to make changes if Claude may prepare changes.',
      'In a new chat, open the + menu and make sure OctaP is on. Claude Desktop shares these connectors: quit it completely and reopen it.',
    ],
    snippet: { label: 'Connector URL', code: MCP_URL },
    commands: 'Open the + menu in a chat, then OctaP.',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    steps: [
      'Add this to ~/.cursor/mcp.json, or to .cursor/mcp.json in a project.',
      'Open Settings → MCP and choose Login next to octap.',
      'Sign in with Google and pick the organization.',
    ],
    snippet: {
      label: 'mcp.json',
      code: JSON.stringify({ mcpServers: { octap: { url: MCP_URL } } }, null, 2),
    },
    commands: 'Type / in the chat.',
  },
  {
    id: 'vscode',
    name: 'VS Code',
    steps: [
      'Add this to .vscode/mcp.json in your project.',
      'Choose Start above the octap server in that file.',
      'Sign in with Google when VS Code asks, and pick the organization.',
    ],
    snippet: {
      label: '.vscode/mcp.json',
      code: JSON.stringify({ servers: { octap: { type: 'http', url: MCP_URL } } }, null, 2),
    },
    commands: 'Type / in the Copilot chat.',
  },
];

/** Who may run a prompt, and whether it needs the connection to allow changes. */
export interface McpPrompt {
  name: string;
  ownerOnly: boolean;
  needsChanges: boolean;
  description: string;
}

/** OctaP's prompts (`@octap/mcp`'s `personas.ts`), which most apps show as slash commands. */
export const MCP_PROMPTS: McpPrompt[] = [
  {
    name: 'find_customer',
    ownerOnly: false,
    needsChanges: false,
    description: 'Find a customer by name, email, phone or POS id, and sum up their status',
  },
  {
    name: 'summarize_member',
    ownerOnly: false,
    needsChanges: false,
    description: "A member's balance, recent points activity and vouchers",
  },
  {
    name: 'check_member_transactions',
    ownerOnly: false,
    needsChanges: false,
    description: 'Pending or failed points transactions of a member',
  },
  {
    name: 'program_summary',
    ownerOnly: false,
    needsChanges: false,
    description: 'How the program did over the last days, compared with the period before',
  },
  {
    name: 'draft_voucher',
    ownerOnly: false,
    needsChanges: true,
    description: 'Turn a sentence into a draft voucher, asking you before it is created',
  },
  {
    name: 'review_api_keys',
    ownerOnly: false,
    needsChanges: false,
    description: 'Unused, old or write-scoped API keys',
  },
  {
    name: 'check_webhooks',
    ownerOnly: false,
    needsChanges: false,
    description: 'Failed webhook deliveries by endpoint, with the likely cause',
  },
  {
    name: 'debug_integration',
    ownerOnly: false,
    needsChanges: false,
    description: 'Failing API calls grouped by cause, with the likely fix',
  },
  {
    name: 'integrate_sdk',
    ownerOnly: false,
    needsChanges: false,
    description: 'Check the integration step by step, and what is missing',
  },
  {
    name: 'review_pending_vouchers',
    ownerOnly: true,
    needsChanges: false,
    description: 'Vouchers waiting for approval, and what to check first',
  },
  {
    name: 'decide_pending_vouchers',
    ownerOnly: true,
    needsChanges: true,
    description: 'Approve or reject each waiting voucher, one at a time',
  },
  {
    name: 'check_budget',
    ownerOnly: true,
    needsChanges: false,
    description: 'The points budget left, and whether to top up',
  },
  {
    name: 'review_console_access',
    ownerOnly: true,
    needsChanges: false,
    description: 'Active and suspended staff, and pending invitations',
  },
];

/** The prompts a person sees: an Owner all of them, a Business Developer the rest. */
export const promptsFor = (owner: boolean) =>
  MCP_PROMPTS.filter((prompt) => owner || !prompt.ownerOnly);

/** Who may use a prompt, in words. */
export const promptAudience = (prompt: Pick<McpPrompt, 'ownerOnly' | 'needsChanges'>) =>
  `${prompt.ownerOnly ? 'Owner' : 'Everyone'}${prompt.needsChanges ? ', with changes allowed' : ''}`;
