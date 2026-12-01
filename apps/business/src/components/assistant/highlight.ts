/**
 * Splits code into parts to color. Small on purpose: strings, comments, numbers and common keywords of
 * the languages an integration is written in, and no more. Text in, text out; nothing is parsed as
 * HTML. No imports, so `node --test` can check it.
 */
export type CodePartKind = 'plain' | 'string' | 'comment' | 'number' | 'keyword';

export interface CodePart {
  kind: CodePartKind;
  text: string;
}

const KEYWORDS =
  'as|async|await|break|case|catch|class|const|continue|def|default|del|elif|else|export|extends|false|False|finally|for|from|function|if|import|in|interface|is|let|new|None|not|null|or|pass|raise|return|select|static|switch|this|throw|true|True|try|type|typeof|undefined|var|void|where|while|with|yield';

/** Languages whose comments start with `#`; the others use `//` and block comments. */
const HASH_COMMENTS = new Set([
  'bash',
  'sh',
  'shell',
  'zsh',
  'python',
  'py',
  'yaml',
  'yml',
  'toml',
]);
const NO_COMMENTS = new Set(['json']);
/** Shown as they are. */
const PLAIN = new Set(['', 'text', 'txt', 'plaintext', 'plain']);

/** Longer code is left plain: coloring it is not worth the wait on every streamed piece. */
const MAX_CHARS = 20_000;

export function highlight(code: string, language: string): CodePart[] {
  const name = language.toLowerCase();
  if (PLAIN.has(name) || code.length > MAX_CHARS) return [{ kind: 'plain', text: code }];
  // A `#` or `//` only starts a comment at the start of a line or after a space, so URLs stay whole.
  const line = HASH_COMMENTS.has(name)
    ? '(?<=^|\\s)#[^\\n]*'
    : '(?<=^|\\s)\\/\\/[^\\n]*|\\/\\*[^]*?\\*\\/';
  const pattern = new RegExp(
    [
      `(?<string>"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'|\`(?:[^\`\\\\]|\\\\.)*\`)`,
      ...(NO_COMMENTS.has(name) ? [] : [`(?<comment>${line})`]),
      `(?<number>\\b\\d+(?:\\.\\d+)?\\b)`,
      `(?<keyword>\\b(?:${KEYWORDS})\\b)`,
    ].join('|'),
    'gm',
  );
  const parts: CodePart[] = [];
  let end = 0;
  for (const match of code.matchAll(pattern)) {
    if (match.index > end) parts.push({ kind: 'plain', text: code.slice(end, match.index) });
    const groups = match.groups ?? {};
    const kind = (['string', 'comment', 'number', 'keyword'] as const).find(
      (candidate) => groups[candidate] !== undefined,
    );
    parts.push({ kind: kind ?? 'plain', text: match[0] });
    end = match.index + match[0].length;
  }
  if (end < code.length) parts.push({ kind: 'plain', text: code.slice(end) });
  return parts;
}
