/** The public developer docs (Starlight site built from octap-core `ts-sdks/docs`). */
export const DOCS_URL = (import.meta.env.VITE_DOCS_URL || 'https://docs.octap.biz').replace(
  /\/$/,
  '',
);

/** The docs pages the console links to, by where a person needs them. */
export const DOCS = {
  home: `${DOCS_URL}/`,
  quickstart: `${DOCS_URL}/get-started/backend-quickstart/`,
  frontendQuickstart: `${DOCS_URL}/get-started/frontend-quickstart/`,
  apiKeys: `${DOCS_URL}/concepts/api-keys-and-scopes/`,
  webhooks: `${DOCS_URL}/guides/receive-webhooks/`,
  verifyWebhooks: `${DOCS_URL}/guides/receive-webhooks/#2-verify-and-handle-events`,
  errors: `${DOCS_URL}/reference/node/errors/#status-codes`,
  mcp: `${DOCS_URL}/mcp/connect-an-mcp-host/`,
  concepts: `${DOCS_URL}/concepts/how-octap-works/`,
  verifySealedDay: `${DOCS_URL}/guides/verify-a-sealed-day/`,
} as const;

/** OctaP's guide site (apps/internal-guide), for how-tos written for business teams. */
export const GUIDE_URL = (
  import.meta.env.VITE_GUIDE_URL || 'https://guide.internal.octap.biz'
).replace(/\/$/, '');

/** The guide pages the console links to. */
export const GUIDE = {
  useWithClaude: `${GUIDE_URL}/#/business/use-octap-with-claude`,
  setUpClaudeApp: `${GUIDE_URL}/#/business/use-octap-with-claude#set-up-the-claude-app`,
  setUpClaudeCode: `${GUIDE_URL}/#/business/use-octap-with-claude#set-up-claude-code`,
  useTheAssistant: `${GUIDE_URL}/#/business/use-the-console-assistant`,
} as const;
