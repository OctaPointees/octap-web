import buildWithClaude from './developers/build-with-claude-and-mcp.md?raw';
import connectToStagingDatabase from './team/connect-to-the-staging-database.md?raw';
import runConsoleAppLocally from './team/run-a-console-app-locally.md?raw';
import setAStagingSecret from './team/set-a-staging-secret.md?raw';
import organizationOnboardingAndEkyc from './team/organization-onboarding-and-ekyc.md?raw';
import { t } from '@octap/shared/i18n';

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
 * Every page of the guide, by category. Category names follow the page language; the pages
 * themselves are written in English only. Add a page by adding a Markdown file under
 * `content/<category>/` and listing it here. The first page of the first category is the home page.
 */
export const CATEGORIES: GuideCategory[] = [
  {
    id: 'developers',
    get title() {
      return t('common.content.developersTitle');
    },
    get audience() {
      return t('common.content.developersAudience');
    },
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
    id: 'team',
    get title() {
      return t('common.content.teamTitle');
    },
    get audience() {
      return t('common.content.teamAudience');
    },
    pages: [
      {
        slug: 'connect-to-the-staging-database',
        title: 'Connect to the staging database without exposing it to the internet',
        summary:
          'Open the staging Postgres in DBeaver or pgAdmin from your laptop through an SSM tunnel: no public address, no open port, no SSH key.',
        body: connectToStagingDatabase,
      },
      {
        slug: 'set-a-staging-secret',
        title: 'Set a staging secret and make it live in one command',
        summary:
          'Save an API key or signing key in AWS Secrets Manager and restart only the services that read it, with infra/secret.sh: hidden input, no restart by hand.',
        body: setAStagingSecret,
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
