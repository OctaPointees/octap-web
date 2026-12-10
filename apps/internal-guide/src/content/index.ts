import buildWithClaude from './developers/build-with-claude-and-mcp.md?raw';
import useOctapWithClaude from './business/use-octap-with-claude.md?raw';
import useTheConsoleAssistant from './business/use-the-console-assistant.md?raw';
import connectToStagingDatabase from './team/connect-to-the-staging-database.md?raw';
import runConsoleAppLocally from './team/run-a-console-app-locally.md?raw';
import organizationOnboardingAndEkyc from './team/organization-onboarding-and-ekyc.md?raw';

export interface GuidePage {
  /** The page's address: `#/<category>/<slug>`. */
  slug: string;
  title: string;
  summary: string;
  /** Markdown. */
  body: string;
}

export interface GuideCategory {
  id: string;
  title: string;
  /** Who the category is written for, shown under its title. */
  audience: string;
  pages: GuidePage[];
}

/**
 * Every page of the guide, by category. Add a page by adding a Markdown file under
 * `content/<category>/` and listing it here. The first page of the first category is the home page.
 */
export const CATEGORIES: GuideCategory[] = [
  {
    id: 'developers',
    title: 'Developers',
    audience: 'For developers building on OctaP',
    pages: [
      {
        slug: 'build-with-claude-and-mcp',
        title: 'Build a web app on OctaP with Claude and MCP',
        summary:
          'Connect a Claude Code session to the OctaP MCP server, then build a loyalty web app that runs locally with a live API key and real members.',
        body: buildWithClaude,
      },
    ],
  },
  {
    id: 'business',
    title: 'Business',
    audience: 'For business owners and their teams',
    pages: [
      {
        slug: 'use-octap-with-claude',
        title: 'Use OctaP with Claude: claude.ai, Claude Desktop and Claude Code',
        summary:
          'Connect Claude to your organization, ask about your program in plain words, and create vouchers you confirm: the set-up for each Claude app, the /octap commands, and what to ask.',
        body: useOctapWithClaude,
      },
      {
        slug: 'use-the-console-assistant',
        title: 'Use the Assistant in the console',
        summary:
          'Open the chat in the console, ask about members, vouchers and campaigns, and confirm the changes it prepares on a card.',
        body: useTheConsoleAssistant,
      },
    ],
  },
  {
    id: 'team',
    title: 'Team',
    audience: 'For the OctaP team',
    pages: [
      {
        slug: 'connect-to-the-staging-database',
        title: 'Connect to the staging database without exposing it to the internet',
        summary:
          'Open the staging Postgres in DBeaver or pgAdmin from your laptop through an SSM tunnel: no public address, no open port, no SSH key.',
        body: connectToStagingDatabase,
      },
      {
        slug: 'run-a-console-app-locally',
        title: 'Run a console app locally: CORS and staying signed in',
        summary:
          "Why a local app's cookie calls to api.octap.biz fail with a CORS error, and how to run it through a proxy or a local Core so a reload keeps you signed in.",
        body: runConsoleAppLocally,
      },
      {
        slug: 'organization-onboarding-and-ekyc',
        title: 'Organization onboarding and eKYC',
        summary:
          'From Google sign-in to a verified organization: the profile set-up, the CCCD and liveness checks, how the eKYC service decides, and what is still to build.',
        body: organizationOnboardingAndEkyc,
      },
    ],
  },
];

export interface Located {
  category: GuideCategory;
  page: GuidePage;
}

/** The page at `<category>/<slug>`, or the home page for an empty or unknown path. */
export function locate(path: string): Located & { found: boolean } {
  const [categoryId, slug] = path.split('/').filter(Boolean);
  const category = CATEGORIES.find((item) => item.id === categoryId);
  const page = category?.pages.find((item) => item.slug === slug);
  if (category && page) return { category, page, found: true };
  const home = CATEGORIES[0];
  return { category: home, page: home.pages[0], found: !path.replace(/\//g, '') };
}

export const hrefOf = (category: GuideCategory, page: GuidePage) => `#/${category.id}/${page.slug}`;
