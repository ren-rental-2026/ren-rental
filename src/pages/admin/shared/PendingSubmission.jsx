/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export default function PendingSubmission({ label, busy, onRetry, recovery }) {
  const [message, retryLabel, action] =
    recovery && !recovery.hasPayload
      ? [
          recovery.status ||
            "The submission details were cleared. Check the original request before submitting again.",
          "Check original submission",
          recovery.check,
        ]
      : [
          `${label} is awaiting confirmation. Retry the original submission to recover its result.`,
          "Retry original submission",
          onRetry,
        ];
  if (recovery && !recovery.pending)
    return recovery.status ? <p role="status">{recovery.status}</p> : null;
  return (
    <div
      role="status"
      className="my-4 flex flex-wrap items-center justify-between gap-3 border border-primary/30 bg-surface-container px-4 py-3 text-sm text-on-surface"
    >
      <span>{message}</span>
      <button
        type="button"
        disabled={busy || recovery?.checking}
        onClick={action}
        className="bg-primary px-3 py-2 text-xs font-bold text-on-primary disabled:opacity-50"
      >
        {busy || recovery?.checking ? "Checking…" : retryLabel}
      </button>
      {recovery && !recovery.hasPayload && (
        <button
          type="button"
          className="underline"
          onClick={recovery.clearAfterReview}
        >
          Clear after reviewing records
        </button>
      )}
    </div>
  );
}
