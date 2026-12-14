import { Fragment } from 'react';

const KEYWORDS = new Set([
  'import',
  'from',
  'export',
  'const',
  'let',
  'await',
  'async',
  'return',
  'if',
  'switch',
  'case',
  'break',
  'try',
  'catch',
  'new',
]);

const TOKEN =
  /(\/\/.*$)|('[^']*'|`[^`]*`|"[^"]*")|(\b\d[\d_]*\b)|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)|(\s+|.)/gm;

/** A few colours are enough to read TypeScript: keywords, strings, calls, numbers, comments. */
function highlight(line: string) {
  const parts: [string, string][] = [];
  for (const match of line.matchAll(TOKEN)) {
    const [text, comment, string, number, call, word] = match;
    if (comment) parts.push(['tok-c', text]);
    else if (string) parts.push(['tok-s', text]);
    else if (number) parts.push(['tok-n', text]);
    else if (call) parts.push([KEYWORDS.has(call) ? 'tok-k' : 'tok-f', text]);
    else if (word) parts.push([KEYWORDS.has(word) ? 'tok-k' : '', text]);
    else parts.push(['', text]);
  }
  return parts;
}

/** Code with line numbers, highlighted in place. The text is code, so it isn't translated. */
export default function Code({ source, numbers = true }: { source: string; numbers?: boolean }) {
  const lines = source.split('\n');
  return (
    <pre className="overflow-x-auto py-4 text-[13px] leading-[1.7]">
      <code className="grid">
        {lines.map((line, index) => (
          <span key={index} className="flex px-5">
            {numbers && (
              <span className="w-7 shrink-0 select-none pr-4 text-right text-white/25">
                {index + 1}
              </span>
            )}
            <span className="whitespace-pre">
              {highlight(line).map(([cls, text], i) =>
                cls ? (
                  <span key={i} className={cls}>
                    {text}
                  </span>
                ) : (
                  <Fragment key={i}>{text}</Fragment>
                ),
              )}
              {line === '' ? ' ' : null}
            </span>
          </span>
        ))}
      </code>
    </pre>
  );
}
