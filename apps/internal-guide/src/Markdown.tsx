import { Children, cloneElement, isValidElement, useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  Copy,
  Info,
  Lightbulb,
  Warning,
  WarningOctagon,
  WarningCircle,
  type Icon,
} from 'phosphor-react';
import { anchorOf } from './headings';

/** The plain text inside a rendered node, for the copy button and heading anchors. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node)
    return textOf((node.props as { children?: ReactNode }).children);
  return '';
}

function CodeBlock({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(textOf(children).replace(/\n$/, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the text can still be selected by hand.
    }
  };
  return (
    <div className="group relative my-4">
      <pre className="overflow-x-auto rounded-box bg-neutral p-4 text-sm leading-relaxed text-neutral-content">
        {children}
      </pre>
      <button
        type="button"
        onClick={() => void copy()}
        className="btn btn-ghost btn-xs absolute top-2 right-2 text-neutral-content opacity-60 group-hover:opacity-100"
        aria-label={copied ? 'Copied' : 'Copy code'}
      >
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </button>
    </div>
  );
}

/**
 * GitHub's alert syntax, so a page can call out a note: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`,
 * `> [!WARNING]` or `> [!CAUTION]` on the first line of a quote. A plain quote stays a note.
 */
const CALLOUTS: Record<string, { title: string; icon: Icon; box: string; head: string }> = {
  NOTE: { title: 'Note', icon: Info, box: 'border-info/30 bg-info/5', head: 'text-info' },
  TIP: {
    title: 'Tip',
    icon: Lightbulb,
    box: 'border-success/30 bg-success/5',
    head: 'text-success',
  },
  IMPORTANT: {
    title: 'Important',
    icon: WarningCircle,
    box: 'border-primary/30 bg-primary/5',
    head: 'text-primary',
  },
  WARNING: {
    title: 'Warning',
    icon: Warning,
    box: 'border-warning/40 bg-warning/5',
    head: 'text-warning',
  },
  CAUTION: {
    title: 'Caution',
    icon: WarningOctagon,
    box: 'border-error/30 bg-error/5',
    head: 'text-error',
  },
};
const MARKER = /^\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/;

/** The quote's kind from its first line, and its children without that marker. */
function calloutOf(children: ReactNode): { kind: string | null; body: ReactNode } {
  let kind: string | null = null;
  let seen = false;
  const body = Children.map(children, (child) => {
    if (seen || !isValidElement<{ children?: ReactNode }>(child)) return child;
    seen = true;
    const parts = Children.toArray(child.props.children);
    const first = parts[0];
    const match = typeof first === 'string' ? MARKER.exec(first) : null;
    if (!match) return child;
    kind = match[1]!;
    const rest = (first as string).slice(match[0].length);
    const remaining = rest ? [rest, ...parts.slice(1)] : parts.slice(1);
    return remaining.length ? cloneElement(child, {}, ...remaining) : null;
  });
  return { kind, body };
}

function Callout({ children }: { children: ReactNode }) {
  const { kind, body } = calloutOf(children);
  if (!kind)
    return (
      <div role="note" className="alert alert-info alert-soft my-4 block [&>p]:my-0">
        {children}
      </div>
    );
  const { title, icon: Glyph, box, head } = CALLOUTS[kind]!;
  return (
    <div role="note" className={`my-5 rounded-box border px-4 py-3 ${box}`}>
      <p className={`mb-1 flex items-center gap-2 text-sm font-semibold ${head}`}>
        <Glyph size={16} weight="fill" aria-hidden />
        {title}
      </p>
      <div className="text-[0.95em] [&>p]:my-1 [&>ul]:my-1">{body}</div>
    </div>
  );
}

const components: Components = {
  h2: ({ children }) => (
    <h2
      id={anchorOf(textOf(children))}
      className="mt-10 mb-3 scroll-mt-20 border-b border-base-300 pb-2 text-xl font-bold"
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 id={anchorOf(textOf(children))} className="mt-6 mb-2 scroll-mt-20 text-lg font-semibold">
      {children}
    </h3>
  ),
  p: ({ children }) => <p className="my-3 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="my-3 list-disc space-y-1.5 pl-6">{children}</ul>,
  // Numbered lists are steps: a number in a circle, joined by a line (`.guide-steps` in index.css).
  ol: ({ children }) => <ol className="guide-steps my-5">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  a: ({ href, children }) => {
    const external = Boolean(href && /^https?:/.test(href));
    return (
      <a
        href={href}
        className="link link-primary"
        {...(external ? { target: '_blank', rel: 'noreferrer' } : {})}
      >
        {children}
      </a>
    );
  },
  blockquote: ({ children }) => <Callout>{children}</Callout>,
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  // A fenced block, with or without a language, always ends in a newline; inline code never holds one.
  // Telling them apart by the language alone styled a plain fence (a diagram) as inline code.
  code: ({ className, children }) =>
    className || String(children).includes('\n') ? (
      <code className={className}>{children}</code>
    ) : (
      <code className="rounded bg-base-300 px-1.5 py-0.5 font-mono text-[0.9em]">{children}</code>
    ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-box border border-base-300">
      <table className="table table-sm">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="bg-base-200">{children}</th>,
};

export function Markdown({ children }: { children: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
      {children}
    </ReactMarkdown>
  );
}
