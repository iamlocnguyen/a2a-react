import type { PeerInteraction } from '../../types/agent';

interface CollaborationTimelineProps {
  interactions: PeerInteraction[];
}

/**
 * Renders sanitized peer-to-peer A2A interactions strictly as plain text
 * with explicit untrusted-output badges (never HTML or Markdown).
 */
export function CollaborationTimeline({ interactions }: CollaborationTimelineProps) {
  if (interactions.length === 0) {
    return null;
  }

  return (
    <div className="mt-2 space-y-2 border-t border-slate-100 pt-2" aria-label="Peer collaboration timeline">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        Agent-to-Agent Collaboration ({interactions.length})
      </p>
      {interactions.map((item, idx) => (
        <article
          key={`${item.peerId}-${idx}`}
          aria-label={`Peer interaction with ${item.peerName}`}
          className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-slate-800"
        >
          <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-semibold text-slate-900">
              {item.peerName}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {item.untrusted && (
                <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950">
                  Untrusted peer output
                </span>
              )}
              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                {item.errorCode ? `${item.state}: ${item.errorCode}` : item.state}
              </span>
            </div>
          </div>

          {item.requestSummary && (
            <div className="mb-1.5 text-[11px] text-slate-600">
              <span className="font-medium">Asked:</span>{' '}
              <span className="break-words">{item.requestSummary}</span>
            </div>
          )}

          {item.replyText && (
            <pre className="whitespace-pre-wrap break-words rounded border border-amber-200/80 bg-white p-2 font-sans text-xs text-slate-800">
              {item.replyText}
            </pre>
          )}
          {item.truncated && (
            <p className="mt-1 text-[10px] text-amber-800">Response truncated for safety.</p>
          )}
        </article>
      ))}
    </div>
  );
}
