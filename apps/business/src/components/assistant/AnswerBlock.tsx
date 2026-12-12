import type { ReactNode } from 'react';
import { Loader } from '@/components/shared/Loader';
import { CampaignsBlock } from './CampaignsBlock';
import { ChartBlock } from './ChartBlock';
import { FollowUpsBlock } from './FollowUpsBlock';
import { MembersBlock } from './MembersBlock';
import {
  readChart,
  readFollowUps,
  readIds,
  readMembers,
  readStats,
  readTable,
  type BlockLanguage,
} from './readers';
import { StatsBlock } from './StatsBlock';
import { TableBlock } from './TableBlock';
import { VouchersBlock } from './VouchersBlock';
import { t } from '@octap/shared/i18n';

/** Checks what the model sent, then draws it; null when it doesn't check. */
type DrawBlock = (value: unknown) => ReactNode;

function block<Data>(
  read: (value: unknown) => Data | null,
  draw: (data: Data) => ReactNode,
): DrawBlock {
  return (value) => {
    const data = read(value);
    return data === null ? null : draw(data);
  };
}

/** Every component the assistant can put in an answer. A new one needs its language in `readers.ts`. */
const BLOCKS: Record<Exclude<BlockLanguage, 'octap-title'>, DrawBlock> = {
  'octap-stats': block(readStats, (stats) => <StatsBlock stats={stats} />),
  'octap-chart': block(readChart, (chart) => <ChartBlock chart={chart} />),
  'octap-table': block(readTable, (table) => <TableBlock table={table} />),
  'octap-members': block(readMembers, (members) => <MembersBlock members={members} />),
  'octap-vouchers': block(readIds, (ids) => <VouchersBlock ids={ids} />),
  'octap-campaigns': block(readIds, (ids) => <CampaignsBlock ids={ids} />),
  'octap-followups': block(readFollowUps, (questions) => <FollowUpsBlock questions={questions} />),
};

interface AnswerBlockProps {
  language: BlockLanguage;
  source: string;
  streaming: boolean;
  /** The code as written. */
  fallback: ReactNode;
}

/**
 * Draws one block, or `fallback` when its JSON doesn't parse or check. While the answer is still
 * arriving, a block that doesn't parse yet is unfinished, so it shows a small loader until the rest
 * comes in.
 */
export function AnswerBlock({ language, source, streaming, fallback }: AnswerBlockProps) {
  if (language === 'octap-title') return null;
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    return streaming ? (
      <Loader
        variant="dots"
        size="sm"
        label={t('components.answerBlock.preparing')}
        className="my-2"
      />
    ) : (
      fallback
    );
  }
  return BLOCKS[language](value) ?? fallback;
}
