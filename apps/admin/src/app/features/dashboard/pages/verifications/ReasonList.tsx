import { reasonCheck, reasonLabel } from './reasons';

/** An attempt's reasons: what each means and what to look at, the service's code kept small. */
export function ReasonList({ reasons }: { reasons: string[] }) {
  if (reasons.length === 0) return <span>–</span>;
  return (
    <ul className="flex flex-col gap-2">
      {reasons.map((code) => (
        <li key={code}>
          <span className="font-medium">{reasonLabel(code)}</span>{' '}
          <code className="text-xs opacity-50">{code}</code>
          {reasonCheck(code) && (
            <span className="block text-xs opacity-70">{reasonCheck(code)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
