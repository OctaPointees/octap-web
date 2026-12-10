import { useState } from 'react';
import { CopyButton, Segmented } from '@/components/shared/Controls';
import { Card } from '@/components/shared/Display';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { promptAudience, promptsFor, SETUP_APPS, type SetupApp } from '../domain/setup';

/**
 * Set up (OCT-438): how to connect each AI app, with what to copy, and the slash commands OctaP
 * gives them. The same steps as docs.octap.biz, "Use OctaP from your AI app".
 */
export function SetupGuide() {
  const { owner } = useOrganization();
  const [appId, setAppId] = useState<SetupApp['id']>('claude-code');
  const app = SETUP_APPS.find((candidate) => candidate.id === appId) ?? SETUP_APPS[0];

  return (
    <div className="animate-reveal flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Connect an app</h2>
          <Segmented
            size="sm"
            value={appId}
            onValueChange={setAppId}
            options={SETUP_APPS.map((candidate) => ({
              value: candidate.id,
              label: candidate.name,
            }))}
          />
        </div>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {app.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium opacity-70">{app.snippet.label}</span>
          <div className="flex items-start gap-2 rounded-field bg-base-200 px-3 py-2">
            <pre className="min-w-0 flex-1 overflow-x-auto font-mono text-xs">
              {app.snippet.code}
            </pre>
            <CopyButton value={app.snippet.code} />
          </div>
        </div>
        <p className="text-sm opacity-70">
          On the sign-in page, tick <strong>Also allow it to make changes</strong> only if the app
          should prepare changes. Every change is shown to you, and nothing happens until you
          confirm it.
        </p>
      </Card>

      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Slash commands</h2>
          <span className="text-xs opacity-60">{app.commands}</span>
        </div>
        <p className="text-sm opacity-70">
          Ready-made instructions OctaP gives your app. You can always just ask in your own words
          instead.
        </p>
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Command</th>
                <th>What it does</th>
                <th>Who</th>
              </tr>
            </thead>
            <tbody>
              {promptsFor(owner).map((prompt) => (
                <tr key={prompt.name}>
                  <td className="font-mono text-xs whitespace-nowrap">{prompt.name}</td>
                  <td className="text-sm">{prompt.description}</td>
                  <td className="text-xs whitespace-nowrap opacity-70">{promptAudience(prompt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-4">
          <DocsLink href={DOCS.mcpGuide}>Use OctaP from your AI app</DocsLink>
          <DocsLink href={DOCS.mcpTools}>Every tool and prompt</DocsLink>
        </div>
      </Card>
    </div>
  );
}
