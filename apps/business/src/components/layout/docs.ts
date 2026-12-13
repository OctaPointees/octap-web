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
  mcpGuide: `${DOCS_URL}/business/use-octap-with-claude/`,
  mcpTools: `${DOCS_URL}/mcp/tools-and-prompts/`,
  concepts: `${DOCS_URL}/concepts/how-octap-works/`,
  verifySealedDay: `${DOCS_URL}/guides/verify-a-sealed-day/`,
  verifyWithoutOctap: `${DOCS_URL}/guides/verify-a-sealed-day/#without-any-octap-tool-from-the-owners-google-drive`,
} as const;
