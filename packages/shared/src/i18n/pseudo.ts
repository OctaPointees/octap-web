import type { PostProcessorModule } from 'i18next';

const PLAIN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MARKED = 'áƀçðéƒĝĥîĵķĺɱñöþǫŕšţûṽŵẋýžÁƁÇÐÉƑĜĤÎĴĶĹṀÑÖÞǪŔŠŢÛṼŴẊÝŽ';

/** `Settings` reads `⟦Šéţţîñĝš⟧`, a third longer, so untranslated text and tight layouts show. */
export function pseudoize(text: string) {
  // Leave tags (`<1>…</1>`) and anything inside braces alone: they are markup and values.
  const accented = text.replace(
    /(<[^>]+>|\{[^}]*\})|([A-Za-z])/g,
    (match, keep: string | undefined) => (keep ? keep : (MARKED[PLAIN.indexOf(match)] ?? match)),
  );
  const padding = '·'.repeat(Math.ceil(text.length * 0.3));
  return `⟦${accented}${padding}⟧`;
}

/** Applies `pseudoize` to every string while the language is `pseudo`. */
export const pseudo: PostProcessorModule = {
  type: 'postProcessor',
  name: 'pseudo',
  process: (value: string, _key, _options, translator: { language?: string }) =>
    translator.language === 'pseudo' ? pseudoize(value) : value,
};
