import { CountChart, DonutChart, LineChart } from '@octap/shared/components/charts';
import { Loader } from '@/components/shared/Loader';
import { useContext, type ReactNode } from 'react';
import { Link } from 'react-router';
import { initials } from '@/app/members/components/initials';
import { useOrganization } from '@/app/organization/hooks/useOrganization';
import { organizationPath } from '@/app/organization/utils';
import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import { OpenMemberContext, type BlockLanguage } from './blockTypes';

/**
 * Rich blocks the assistant can put in an answer: a fenced code block whose language is one of
 * these, with JSON inside. The model picks from components built here, filled with data checked
 * here, so it never writes HTML into the page. A block that doesn't parse or check shows as code.
 *
 * ```octap-stats
 * [{ "label": "Transactions", "value": 142, "hint": "24 to 30 Nov" }]
 * ```
 * ```octap-chart
 * { "type": "line" | "bar" | "donut", "title": "…", "data": [{ "label": "Mon", "value": 12 }] }
 * ```
 * ```octap-table
 * { "columns": ["Member", "Points"], "rows": [["Minh", 320]] }
 * ```
 * ```octap-members
 * [{ "id": "<member id>", "name": "Đào Hữu Bảo", "detail": "320 points" }]
 * ```
 */
type Stat = { label: string; value: number | string; hint?: string };
type ChartBlock = {
  type: 'line' | 'bar' | 'donut';
  title?: string;
  data: { label: string; value: number }[];
};
type TableBlock = { columns: string[]; rows: (string | number | null)[][] };
type MemberItem = { id: string; name: string; detail?: string };

const isText = (value: unknown): value is string => typeof value === 'string';
const isFigure = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/** Limits that keep a block readable in the chat panel, whatever the model sends. */
const MAX_STATS = 6;
const MAX_POINTS = 60;
const MAX_ROWS = 50;
const MAX_COLUMNS = 8;
const MAX_MEMBERS = 50;
/** Members shown before "and N more". */
const SHOWN_MEMBERS = 10;

function readStats(value: unknown): Stat[] | null {
  if (!Array.isArray(value) || !value.length) return null;
  const stats = value.slice(0, MAX_STATS);
  return stats.every(
    (stat) =>
      stat &&
      isText(stat.label) &&
      (isText(stat.value) || isFigure(stat.value)) &&
      (stat.hint === undefined || isText(stat.hint)),
  )
    ? (stats as Stat[])
    : null;
}

function readChart(value: unknown): ChartBlock | null {
  const chart = value as Partial<ChartBlock> | null;
  if (!chart || !['line', 'bar', 'donut'].includes(chart.type as string)) return null;
  if (chart.title !== undefined && !isText(chart.title)) return null;
  if (!Array.isArray(chart.data) || !chart.data.length) return null;
  const data = chart.data.slice(0, MAX_POINTS);
  return data.every((point) => point && isText(point.label) && isFigure(point.value))
    ? { type: chart.type!, title: chart.title, data }
    : null;
}

function readTable(value: unknown): TableBlock | null {
  const table = value as Partial<TableBlock> | null;
  if (!table || !Array.isArray(table.columns) || !Array.isArray(table.rows)) return null;
  const columns = table.columns.slice(0, MAX_COLUMNS);
  if (!columns.length || !columns.every(isText)) return null;
  const rows = table.rows.slice(0, MAX_ROWS);
  const isCell = (cell: unknown) => cell === null || isText(cell) || isFigure(cell);
  return rows.every((row) => Array.isArray(row) && row.every(isCell))
    ? { columns, rows: rows.map((row) => row.slice(0, columns.length)) }
    : null;
}

function readMembers(value: unknown): MemberItem[] | null {
  if (!Array.isArray(value) || !value.length) return null;
  const members = value.slice(0, MAX_MEMBERS);
  return members.every(
    (member) =>
      member &&
      isText(member.id) &&
      isText(member.name) &&
      (member.detail === undefined || isText(member.detail)),
  )
    ? (members as MemberItem[])
    : null;
}

/** Donut slices take the theme's colors in turn. */
const SLICE_COLORS = [
  'var(--color-primary)',
  'var(--color-success)',
  'var(--color-error)',
  'var(--color-info)',
  'var(--color-warning)',
  'var(--color-secondary)',
  'var(--color-accent)',
];

function Stats({ stats }: { stats: Stat[] }) {
  return (
    <div className="my-2 grid grid-cols-2 gap-2">
      {stats.map((stat, index) => (
        <div key={index} className="rounded-field bg-base-200 px-3 py-2">
          <p className="text-xs opacity-60">{stat.label}</p>
          <p className="text-xl font-bold tabular-nums">
            {isFigure(stat.value) ? fmtNumber(stat.value) : stat.value}
          </p>
          {stat.hint && <p className="text-xs opacity-60">{stat.hint}</p>}
        </div>
      ))}
    </div>
  );
}

function Chart({ chart }: { chart: ChartBlock }) {
  const label = chart.title ?? 'Chart';
  return (
    <figure className="my-2 rounded-field bg-base-200 p-3">
      {chart.title && <figcaption className="mb-2 text-xs font-semibold">{chart.title}</figcaption>}
      {chart.type === 'line' ? (
        <LineChart data={chart.data} label={label} height={160} />
      ) : chart.type === 'bar' ? (
        <CountChart data={chart.data} label={label} height={160} />
      ) : (
        <div className="flex items-center gap-4">
          <div className="size-28 shrink-0">
            <DonutChart
              data={chart.data.map((point, index) => ({
                ...point,
                color: SLICE_COLORS[index % SLICE_COLORS.length],
              }))}
              label={label}
              height={112}
            />
          </div>
          <ul className="flex min-w-0 flex-col gap-1 text-xs">
            {chart.data.map((point, index) => (
              <li key={index} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: SLICE_COLORS[index % SLICE_COLORS.length] }}
                />
                <span className="truncate">{point.label}</span>
                <span className="ml-auto pl-2 font-semibold tabular-nums">
                  {fmtNumber(point.value)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </figure>
  );
}

function Table({ table }: { table: TableBlock }) {
  return (
    <div className="my-4 overflow-x-auto rounded-field bg-base-200 mx-auto ring-2 ring-base-300">
      <table className="table w-full">
        <thead>
          <tr>
            {table.columns.map((column, index) => (
              <th key={index} className="whitespace-nowrap">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {table.columns.map((_, cellIndex) => {
                const cell = row[cellIndex];
                return (
                  <td key={cellIndex} className={cn({ 'text-right tabular-nums': isFigure(cell) })}>
                    {isFigure(cell) ? fmtNumber(cell) : (cell ?? '')}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Members as a compact list with their initials, like the Members page. Each opens the member
 * panel; past the first ten, the rest are a count that links to the Members page.
 */
function Members({ members }: { members: MemberItem[] }) {
  const openMember = useContext(OpenMemberContext);
  const { slug } = useOrganization();
  const hidden = members.length - SHOWN_MEMBERS;
  return (
    <div className="my-2 overflow-hidden rounded-field bg-base-200">
      <ul className="divide-y divide-base-300">
        {members.slice(0, SHOWN_MEMBERS).map((member) => {
          const row = (
            <>
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary"
              >
                {initials(member.name)}
              </span>
              <span className="min-w-0 flex-1 truncate">{member.name}</span>
              {member.detail && (
                <span className="shrink-0 text-xs opacity-60 tabular-nums">{member.detail}</span>
              )}
            </>
          );
          return (
            <li key={member.id}>
              {openMember ? (
                <button
                  type="button"
                  className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-1.5 text-left outline-none hover:bg-base-300 focus-visible:bg-base-300"
                  onClick={() => openMember(member.id)}
                >
                  {row}
                </button>
              ) : (
                <div className="flex items-center gap-2.5 px-3 py-1.5">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <Link
          className="block border-t border-base-300 px-3 py-1.5 text-xs opacity-70 hover:opacity-100"
          to={organizationPath(slug, 'members')}
        >
          and {fmtNumber(hidden)} more on the Members page
        </Link>
      )}
    </div>
  );
}

/**
 * Draws one block, or `fallback` (the code as written) when its JSON doesn't parse or check.
 * While the answer is still arriving, a block that doesn't parse yet is unfinished, so it shows a
 * small loader until the rest comes in.
 */
export function AnswerBlock({
  language,
  source,
  streaming,
  fallback,
}: {
  language: BlockLanguage;
  source: string;
  streaming: boolean;
  fallback: ReactNode;
}) {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    return streaming ? (
      <Loader variant="dots" size="sm" label="Preparing" className="my-2" />
    ) : (
      fallback
    );
  }
  if (language === 'octap-stats') {
    const stats = readStats(value);
    return stats ? <Stats stats={stats} /> : fallback;
  }
  if (language === 'octap-chart') {
    const chart = readChart(value);
    return chart ? <Chart chart={chart} /> : fallback;
  }
  if (language === 'octap-members') {
    const members = readMembers(value);
    return members ? <Members members={members} /> : fallback;
  }
  const table = readTable(value);
  return table ? <Table table={table} /> : fallback;
}
