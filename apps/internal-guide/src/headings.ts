/** A heading's anchor id: `## 1. Create the project` becomes `1-create-the-project`. */
export const anchorOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** The page's `##` headings, for its table of contents. */
export function headingsOf(markdown: string): { id: string; text: string }[] {
  const inCode = { open: false };
  return markdown.split('\n').flatMap((line) => {
    if (line.startsWith('```')) inCode.open = !inCode.open;
    if (inCode.open || !line.startsWith('## ')) return [];
    const text = line.slice(3).replace(/[`*]/g, '').trim();
    return [{ id: anchorOf(text), text }];
  });
}
