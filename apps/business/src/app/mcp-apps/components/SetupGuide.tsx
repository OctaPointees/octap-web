import { useState, type CSSProperties, type ReactNode } from 'react';
import { CaretDown, Command, Info, PlugsConnected, type Icon } from 'phosphor-react';
import { t } from '@octap/shared/i18n';
import { Trans } from '@octap/shared/language';
import { STAT_TONES, type StatTone } from '@octap/shared/components';
import { CopyButton, Segmented } from '@/components/shared/Controls';
import { Card } from '@/components/shared/Display';
import { DocsLink } from '@/components/shared/DocsLink';
import { DOCS } from '@/components/layout/docs';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { cn } from '@/utils/cn';
import { promptAudience, promptsFor, SETUP_APPS, type SetupApp } from '../domain/setup';

/**
 * Set up: how to connect each AI app, with what to copy, and the slash commands OctaP
 * gives them. The same steps as docs.octap.biz, "Use OctaP with Claude".
 */
export function SetupGuide() {
  const { owner } = useOrganization();
  const [appId, setAppId] = useState<SetupApp['id']>('claude-code');
  const app = SETUP_APPS.find((candidate) => candidate.id === appId) ?? SETUP_APPS[0];

  return (
    <div className="animate-reveal flex flex-col gap-6">
      <ToneCard tone="blue">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Heading icon={PlugsConnected}>{t('mcp-apps.setupGuide.connectAnApp')}</Heading>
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
        <ol className="flex flex-col gap-2.5 text-sm">
          {app.steps.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-(--card-tone) text-xs font-semibold text-white tabular-nums">
                {index + 1}
              </span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium opacity-70">{app.snippet.label}</span>
          <div className="flex items-start gap-2 rounded-field border border-(--card-tone)/20 bg-(--card-tone)/5 px-3 py-2">
            <pre className="min-w-0 flex-1 overflow-x-auto py-0.5 font-mono text-xs">
              {app.snippet.code}
            </pre>
            <CopyButton value={app.snippet.code} />
          </div>
        </div>
        <div role="note" className="alert alert-info alert-soft items-start text-sm">
          <Info size={18} weight="bold" className="mt-0.5 shrink-0" aria-hidden />
          <p>
            <Trans i18nKey="mcp-apps.setupGuide.allowChangesHint" components={{ b: <strong /> }} />
          </p>
        </div>
      </ToneCard>

      <ToneCard tone="teal">
        {/* Folded until asked for: most come here to connect an app, not to read the list. */}
        <details className="group">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
            <Heading icon={Command}>{t('mcp-apps.setupGuide.slashCommands')}</Heading>
            <span className="flex items-center gap-2">
              <span className="badge badge-ghost badge-sm">{app.commands}</span>
              <CaretDown
                size={16}
                className="opacity-60 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden
              />
            </span>
          </summary>
          <div className="mt-5 flex flex-col gap-5">
            <p className="text-sm opacity-70">{t('mcp-apps.setupGuide.slashCommandsHint')}</p>
            <div className="overflow-x-auto rounded-field border border-base-300 bg-base-100">
              <table className="table table-sm">
                <thead className="bg-base-200/60">
                  <tr>
                    <th>{t('mcp-apps.setupGuide.command')}</th>
                    <th>{t('mcp-apps.setupGuide.whatItDoes')}</th>
                    <th>{t('mcp-apps.setupGuide.who')}</th>
                  </tr>
                </thead>
                <tbody>
                  {promptsFor(owner).map((prompt) => (
                    <tr key={prompt.name}>
                      <td className="whitespace-nowrap">
                        <code className="rounded-field bg-(--card-tone)/10 px-1.5 py-0.5 font-mono text-xs text-(--card-tone)">
                          {prompt.name}
                        </code>
                      </td>
                      <td className="text-sm">{prompt.description}</td>
                      <td className="whitespace-nowrap">
                        {/* The Owner's own commands stand out from everyone's. */}
                        <span
                          className={cn(
                            'badge badge-sm',
                            prompt.ownerOnly ? 'badge-soft badge-secondary' : 'badge-ghost',
                          )}
                        >
                          {promptAudience(prompt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-4">
              <DocsLink href={DOCS.mcpGuide}>
                {t('components.helpMenu.useOctapWithClaude')}
              </DocsLink>
              <DocsLink href={DOCS.mcpTools}>
                {t('mcp-apps.setupGuide.everyToolAndPrompt')}
              </DocsLink>
            </div>
          </div>
        </details>
      </ToneCard>
    </div>
  );
}

/** A card washed faintly from its corner in `tone`, which its numbers, code and icon take too. */
function ToneCard({ tone, children }: { tone: StatTone; children: ReactNode }) {
  return (
    <div style={{ '--card-tone': STAT_TONES[tone] } as CSSProperties}>
      <Card className="[--wash-strength:8%]" bodyClassName="flex flex-col gap-5">
        {children}
      </Card>
    </div>
  );
}

/** A card's title after its icon, in a soft square of the card's tone. */
function Heading({ icon: HeadingIcon, children }: { icon: Icon; children: ReactNode }) {
  return (
    <h2 className="flex items-center gap-2.5 font-semibold">
      <span className="grid size-8 place-items-center rounded-field bg-(--card-tone)/10 text-(--card-tone)">
        <HeadingIcon size={18} weight="bold" aria-hidden />
      </span>
      {children}
    </h2>
  );
}
