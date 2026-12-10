import { Menu } from '@base-ui/react/menu';
import { ArrowSquareOut, BookOpen, Question } from 'phosphor-react';
import { DOCS, GUIDE } from './docs';
import { item, popup, separator } from './menuStyles';

const links: Array<[label: string, href: string]> = [
  ['How OctaP works', DOCS.concepts],
  ['Backend quickstart', DOCS.quickstart],
  ['API keys and scopes', DOCS.apiKeys],
  ['Receive webhooks', DOCS.webhooks],
  ['Connect an MCP app', DOCS.mcp],
  ['Use the console Assistant', GUIDE.useTheAssistant],
  ['Use OctaP with Claude', GUIDE.useWithClaude],
];

/** Help in the top bar: the public docs and the guide, opened in a new tab. */
export function HelpMenu() {
  return (
    <Menu.Root>
      <Menu.Trigger aria-label="Help and docs" className="btn btn-ghost btn-square btn-sm">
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
              <span className="flex-1 font-medium">Documentation</span>
              <ArrowSquareOut size={14} className="opacity-50" />
            </Menu.Item>
            <div className={separator} />
            {links.map(([label, href]) => (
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
              render={<a href="/terms" target="_blank" rel="noreferrer" />}
            >
              <span className="flex-1">OctaP Terms</span>
              <ArrowSquareOut size={14} className="opacity-50" />
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
