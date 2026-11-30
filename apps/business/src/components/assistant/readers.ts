/**
 * What the assistant can put in an answer besides text: a fenced code block whose language is one of
 * these, with JSON inside. The model picks from components built here, filled with data checked here,
 * so it never writes HTML into the page. A block that doesn't check shows as code.
 *
 * Core's prompt describes the same shapes (`assistant.service.ts` in octap-core). Keep them in step.
 * Saved chats hold blocks too, so a shape that was once valid stays valid.
 *
 * Plain functions with no imports, so `node --test` can check them.
 */
export const BLOCK_LANGUAGES = [
  'octap-stats',
  'octap-chart',
  'octap-table',
  'octap-members',
  'octap-vouchers',
  'octap-campaigns',
  'octap-followups',
  // The chat's title, on its first answer: named by it, never drawn (`takeTitle`).
  'octap-title',
] as const;
export type BlockLanguage = (typeof BLOCK_LANGUAGES)[number];

export const isBlockLanguage = (language: string): language is BlockLanguage =>
  (BLOCK_LANGUAGES as readonly string[]).includes(language);

export interface Stat {
  label: string;
  value: number | string;
  hint?: string;
}

/** One value per label: a line, bars or a donut. */
export interface SingleChart {
  kind: 'single';
  type: 'line' | 'bar' | 'donut';
  title?: string;
  data: { label: string; value: number }[];
}

/** Two or three figures over the same labels, each drawn as bars or a line. */
export interface SeriesChartBlock {
  kind: 'series';
  title?: string;
  series: { name: string; type: 'bar' | 'line' }[];
  data: { label: string; values: number[] }[];
}

export type ChartData = SingleChart | SeriesChartBlock;

export interface TableData {
  columns: string[];
  rows: (string | number | null)[][];
}

export interface MemberItem {
  id: string;
  name: string;
  detail?: string;
}

/** Limits that keep a block readable in the chat, whatever the model sends. */
const MAX_STATS = 6;
const MAX_POINTS = 60;
const MAX_SERIES = 3;
const MAX_ROWS = 50;
const MAX_COLUMNS = 8;
const MAX_MEMBERS = 50;
const MAX_IDS = 12;
const MAX_FOLLOW_UPS = 3;
const MAX_FOLLOW_UP_CHARS = 160;

const isText = (value: unknown): value is string => typeof value === 'string';
const isFigure = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isOptionalText = (value: unknown) => value === undefined || isText(value);
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** A list with something in it, cut to `max`, or null. */
const listOf = (value: unknown, max: number): unknown[] | null =>
  Array.isArray(value) && value.length > 0 ? value.slice(0, max) : null;

const isStat = (value: unknown): value is Stat =>
  isObject(value) &&
  isText(value.label) &&
  (isText(value.value) || isFigure(value.value)) &&
  isOptionalText(value.hint);

export function readStats(value: unknown): Stat[] | null {
  const stats = listOf(value, MAX_STATS);
  return stats?.every(isStat) ? stats : null;
}

const isPoint = (value: unknown): value is SingleChart['data'][number] =>
  isObject(value) && isText(value.label) && isFigure(value.value);

const isSeries = (value: unknown): value is { name: string; type?: 'bar' | 'line' } =>
  isObject(value) &&
  isText(value.name) &&
  (value.type === undefined || value.type === 'bar' || value.type === 'line');

export function readChart(value: unknown): ChartData | null {
  if (!isObject(value)) return null;
  const { type } = value;
  const title = value.title;
  if (title !== undefined && !isText(title)) return null;
  if (value.series !== undefined) {
    if (type !== 'line' && type !== 'bar' && type !== 'mixed') return null;
    const series = listOf(value.series, MAX_SERIES + 1);
    // Cutting a series off would leave a chart that says something else.
    if (!series || series.length > MAX_SERIES || !series.every(isSeries)) return null;
    const isSeriesPoint = (point: unknown): point is SeriesChartBlock['data'][number] =>
      isObject(point) &&
      isText(point.label) &&
      Array.isArray(point.values) &&
      point.values.length === series.length &&
      point.values.every(isFigure);
    const data = listOf(value.data, MAX_POINTS);
    if (!data?.every(isSeriesPoint)) return null;
    return {
      kind: 'series',
      title,
      // In a mixed chart each series says what it is; otherwise they are all the chart's type.
      series: series.map(({ name, type: own }) => ({
        name,
        type: type === 'mixed' ? (own ?? 'bar') : type,
      })),
      data,
    };
  }
  if (type !== 'line' && type !== 'bar' && type !== 'donut') return null;
  const data = listOf(value.data, MAX_POINTS);
  return data?.every(isPoint) ? { kind: 'single', type, title, data } : null;
}

const isCell = (value: unknown): value is string | number | null =>
  value === null || isText(value) || isFigure(value);

export function readTable(value: unknown): TableData | null {
  if (!isObject(value) || !Array.isArray(value.columns) || !Array.isArray(value.rows)) return null;
  const columns: unknown[] = value.columns.slice(0, MAX_COLUMNS);
  const rows: unknown[] = value.rows.slice(0, MAX_ROWS);
  const isRow = (row: unknown): row is TableData['rows'][number] =>
    Array.isArray(row) && row.every(isCell);
  if (!columns.length || !columns.every(isText) || !rows.every(isRow)) return null;
  return { columns, rows: rows.map((row) => row.slice(0, columns.length)) };
}

const isMember = (value: unknown): value is MemberItem =>
  isObject(value) && isText(value.id) && isText(value.name) && isOptionalText(value.detail);

export function readMembers(value: unknown): MemberItem[] | null {
  const members = listOf(value, MAX_MEMBERS);
  return members?.every(isMember) ? members : null;
}

/** Ids only: the console loads the rest itself, so the model can't show made-up details. */
export function readIds(value: unknown): string[] | null {
  const ids = listOf(value, MAX_IDS);
  return ids?.every((id): id is string => isText(id) && id.trim().length > 0)
    ? [...new Set(ids)]
    : null;
}

export function readFollowUps(value: unknown): string[] | null {
  const questions = listOf(value, MAX_FOLLOW_UPS);
  return questions?.every(
    (question): question is string =>
      isText(question) && question.trim().length > 0 && question.length <= MAX_FOLLOW_UP_CHARS,
  )
    ? questions.map((question) => question.trim())
    : null;
}

/** Whether an answer already ends with questions to ask next that can be shown. */
export function hasFollowUps(answer: string): boolean {
  return [...answer.matchAll(/```octap-followups\s*?\n([^]*?)```/g)].some(([, source]) => {
    try {
      return readFollowUps(JSON.parse(source)) !== null;
    } catch {
      return false;
    }
  });
}
