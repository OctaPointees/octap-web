import { Menu } from '@base-ui/react/menu';
import { ArrowSquareOut, BookOpen, Question } from 'phosphor-react';
import { DOCS, TERMS_URL } from './docs';
import { item, popup, separator } from '@octap/shared/frame';
import { t } from '@octap/shared/i18n';

const links = (): Array<[label: string, href: string]> => [
  [t('components.helpMenu.howOctapWorks'), DOCS.concepts],
  [t('components.helpMenu.backendQuickstart'), DOCS.quickstart],
  [t('components.helpMenu.apiKeysAndScopes'), DOCS.apiKeys],
  [t('components.helpMenu.receiveWebhooks'), DOCS.webhooks],
  [t('components.helpMenu.useOctapWithClaude'), DOCS.mcpGuide],
];

/** Help in the top bar: the public docs, opened in a new tab. */
export function HelpMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={t('components.helpMenu.helpAndDocs')}
        className="btn btn-ghost btn-square btn-sm"
      >
        <Question size={20} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup className={popup}>
            <Menu.Item
              className={item}
              render={<a href={DOCS.home} target="_blank" rel="noreferrer" />}
            >
              <BookOpen size={16} />
              <span className="flex-1 font-medium">{t('components.helpMenu.documentation')}</span>
              <ArrowSquareOut size={14} className="opacity-50" />
            </Menu.Item>
            <div className={separator} />
            {links().map(([label, href]) => (
              <Menu.Item
                key={href}
                className={item}
                render={<a href={href} target="_blank" rel="noreferrer" />}
              >
                <span className="flex-1">{label}</span>
                <ArrowSquareOut size={14} className="opacity-50" />
              </Menu.Item>
            ))}
            <div className={separator} />
            <Menu.Item
              className={item}
              render={<a href={TERMS_URL} target="_blank" rel="noreferrer" />}
            >
              <span className="flex-1">{t('components.helpMenu.octapTerms')}</span>
              <ArrowSquareOut size={14} className="opacity-50" />
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
