import { cn } from '@/utils/cn';
import { fmtNumber } from '@/utils/format';
import type { TableData } from './readers';

/** Rows worth comparing, scrolling sideways rather than widening the chat. */
export function TableBlock({ table }: { table: TableData }) {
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
                  <td
                    key={cellIndex}
                    className={cn({ 'text-right tabular-nums': typeof cell === 'number' })}
                  >
                    {typeof cell === 'number' ? fmtNumber(cell) : (cell ?? '')}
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
