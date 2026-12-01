/** Marks a key that works against the test ledger, not real points. */
export function SandboxBadge() {
  return (
    <span
      className="badge badge-soft badge-info badge-sm shrink-0"
      title="Uses a separate test ledger and never touches real points"
    >
      Sandbox
    </span>
  );
}
