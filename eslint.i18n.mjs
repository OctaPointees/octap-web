import i18next from 'eslint-plugin-i18next';

/**
 * Words on screen go through `t()` so they can be read in Vietnamese (see `npm run i18n:check`). This
 * stops new English text written straight into JSX. Brand names, codes, numbers and punctuation
 * are not words to translate.
 */
export const noLiteralText = {
  files: ['**/*.tsx'],
  plugins: { i18next },
  rules: {
    'i18next/no-literal-string': [
      'error',
      {
        mode: 'jsx-text-only',
        words: {
          exclude: [
            'OctaP',
            'OctaPoint',
            'Sui',
            'SePay',
            'VietQR',
            'MCP',
            'API',
            'FAQ',
            'EN',
            'VI',
            'p50',
            'p95',
            '<file>',
            'octap-records-….json',
            '[A-Z]+-\\d+',
            '[A-Z_-]+',
            '[0-9\\s!-/:-@[-`{-~·•…–—→›‹×✓✗○●↻⚠₫%“”‘’]+',
          ],
        },
      },
    ],
  },
};
