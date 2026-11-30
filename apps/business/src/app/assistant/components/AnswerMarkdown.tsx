import { useMemo, type ComponentProps, type ElementType } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/utils/cn';
import { AnswerBlock } from '@/components/assistant/AnswerBlock';
import { CodeBlock } from '@/components/assistant/CodeBlock';
import { isBlockLanguage } from '@/components/assistant/readers';

/**
 * An element for react-markdown with our classes added. react-markdown also passes the syntax-tree
 * `node`, which isn't an HTML attribute, so it is left off.
 */
function styled<Tag extends ElementType>(Tag: Tag, classes: string, extra?: ComponentProps<Tag>) {
  return function Styled({ node, className, ...props }: ComponentProps<Tag> & { node?: unknown }) {
    void node;
    const Element = Tag as ElementType;
    return <Element {...extra} {...props} className={cn(classes, className)} />;
  };
}

/**
 * How each Markdown element looks inside an answer bubble. Kept small and close to the text size,
 * since a chat answer is short; tables scroll sideways rather than widening the panel.
 */
const COMPONENTS: Components = {
  p: styled('p', 'my-2 first:mt-0 last:mb-0'),
  h1: styled('h3', 'mt-3 mb-1.5 text-base font-bold first:mt-0'),
  h2: styled('h3', 'mt-3 mb-1.5 text-base font-bold first:mt-0'),
  h3: styled('h4', 'mt-3 mb-1 font-semibold first:mt-0'),
  h4: styled('h4', 'mt-3 mb-1 font-semibold first:mt-0'),
  ul: styled('ul', 'my-2 list-disc space-y-1 pl-5'),
  ol: styled('ol', 'my-2 list-decimal space-y-1 pl-5'),
  a: styled('a', 'link link-primary', { target: '_blank', rel: 'noopener noreferrer' }),
  strong: styled('strong', 'font-semibold'),
  blockquote: styled('blockquote', 'my-2 border-l-2 border-base-content/20 pl-3 opacity-80'),
  hr: styled('hr', 'my-3 border-base-content/15'),
  // Inline code gets a small chip; code in a block sits in `pre`'s box (react-markdown gives it a
  // `language-…` class), and `[pre_&]` takes the chip off there.
  code: styled(
    'code',
    'rounded bg-base-300 px-1 py-0.5 font-mono text-xs [pre_&]:bg-transparent [pre_&]:p-0',
  ),
  table: function Table({ node, ...props }) {
    void node;
    return (
      <div className="my-2 overflow-x-auto">
        <table className="table table-xl w-full" {...props} />
      </div>
    );
  },
  th: styled('th', 'whitespace-nowrap'),
};

/** The part of the syntax tree a code block needs: its `language-…` class and its text. */
type CodeNode = {
  tagName?: string;
  properties?: { className?: unknown };
  children?: { value?: string }[];
};

/** A block's language, empty without one, and text, read from the `code` element inside `pre`. */
function fencedBlock(pre: unknown): { language: string; source: string } | null {
  const code = (pre as { children?: CodeNode[] } | undefined)?.children?.[0];
  if (code?.tagName !== 'code') return null;
  const classes = Array.isArray(code.properties?.className) ? code.properties.className : [];
  const language =
    classes
      .find((name): name is string => typeof name === 'string' && name.startsWith('language-'))
      ?.slice('language-'.length) ?? '';
  return { language, source: (code.children ?? []).map((child) => child.value ?? '').join('') };
}

const Pre = styled('pre', 'my-2 overflow-x-auto rounded-field bg-base-300 p-3 text-xs');

/**
 * An assistant answer, written by the model in Markdown (GitHub style, for its tables). Rendered as
 * React elements, never as raw HTML: HTML in an answer shows as text, so nothing the model writes
 * can run in the page. Fenced blocks tagged `octap-…` are drawn as stats, charts and
 * so on (`components/assistant`); `streaming` says the answer is still arriving, so a half-written block waits.
 */
export function AnswerMarkdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const components = useMemo<Components>(
    () => ({
      ...COMPONENTS,
      pre: function AnswerPre(props) {
        const block = fencedBlock(props.node);
        if (!block) return <Pre {...props} />;
        const code = <CodeBlock code={block.source} language={block.language} />;
        return isBlockLanguage(block.language) ? (
          <AnswerBlock
            language={block.language}
            source={block.source}
            streaming={streaming}
            fallback={code}
          />
        ) : (
          code
        );
      },
    }),
    [streaming],
  );

  return (
    <Markdown remarkPlugins={[remarkGfm]} components={components}>
      {text}
    </Markdown>
  );
}
