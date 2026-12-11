import { CopyButton } from '@/components/shared/Controls';
import { cn } from '@/utils/cn';
import { highlight, type CodePartKind } from './highlight';
import { t } from '@octap/shared/i18n';

const PART_CLASSES: Record<CodePartKind, string> = {
  plain: '',
  string: 'text-success',
  get comment() {
    return t('components.codeBlock.italicOpacity60');
  },

  number: 'text-info',
  keyword: 'font-semibold text-primary',
};

/** A block of code in an answer: what it is, a copy button, and the code lightly colored. */
export function CodeBlock({ code, language }: { code: string; language: string }) {
  return (
    <div className="my-2 overflow-hidden rounded-field bg-base-300">
      <div className="flex items-center justify-between gap-2 border-b border-base-content/10 py-0.5 pr-1 pl-3">
        <span className="font-mono text-xs opacity-60">
          {language || t('components.codeBlock.text')}
        </span>
        <CopyButton value={code.replace(/\n$/, '')} label={t('components.codeBlock.code')} />
      </div>
      <pre className="scrollbar-thin overflow-x-auto p-3 font-mono text-xs">
        <code>
          {highlight(code, language).map((part, index) => (
            <span key={index} className={cn(PART_CLASSES[part.kind])}>
              {part.text}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
