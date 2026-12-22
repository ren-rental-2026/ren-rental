/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export default function PendingSubmission({ label, busy, onRetry }) {
  return (
    <div
      role="status"
      className="my-4 flex flex-wrap items-center justify-between gap-3 border border-primary/30 bg-surface-container px-4 py-3 text-sm text-on-surface"
    >
      <span>
        {label} is awaiting confirmation. Retry the original submission to
        recover its result.
      </span>
      <button
        type="button"
        disabled={busy}
        onClick={onRetry}
        className="bg-primary px-3 py-2 text-xs font-bold text-on-primary disabled:opacity-50"
      >
        {busy ? "Checking…" : "Retry original submission"}
      </button>
    </div>
  );
}
