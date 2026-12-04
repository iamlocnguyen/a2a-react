import { useState } from 'react';
import { PeerForm } from './PeerForm';
import type { CreatePeerPayload, PeerAgent, UpdatePeerPayload } from '../../types/agent';

interface PeerPanelProps {
  peers: PeerAgent[];
  busyPeerId: string | null;
  actionError: string | null;
  onCreatePeer: (payload: CreatePeerPayload) => Promise<void>;
  onUpdatePeer: (id: string, payload: UpdatePeerPayload) => Promise<void>;
  onRefreshPeer: (id: string) => Promise<void>;
  onDeletePeer: (peer: PeerAgent) => Promise<void>;
}

const STATUS_STYLES: Record<PeerAgent['status'], string> = {
  READY: 'bg-emerald-100 text-emerald-800',
  NEVER_SYNCED: 'bg-amber-100 text-amber-800',
  ERROR: 'bg-rose-100 text-rose-800',
};

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl).protocol === 'https:';
  } catch {
    return false;
  }
}

export function PeerPanel({
  peers,
  busyPeerId,
  actionError,
  onCreatePeer,
  onUpdatePeer,
  onRefreshPeer,
  onDeletePeer,
}: PeerPanelProps) {
  const [editingPeer, setEditingPeer] = useState<PeerAgent | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function handleUpdate(id: string, payload: UpdatePeerPayload) {
    await onUpdatePeer(id, payload);
    setEditingPeer(null);
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-slate-900">
          Peer A2A Agents ({peers.length})
        </h2>
        <p className="text-xs text-slate-500">
          Register external A2A agents and discover their skills so your orchestrator can delegate requests.
        </p>
      </div>

      <div className="mb-4">
        <PeerForm
          key={editingPeer ? `${editingPeer.id}-${editingPeer.version}` : 'new-peer'}
          editingPeer={editingPeer}
          onCreate={onCreatePeer}
          onUpdate={handleUpdate}
          onCancelEdit={() => setEditingPeer(null)}
        />
      </div>

      {actionError && (
        <div
          role="alert"
          className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {actionError}
        </div>
      )}

      {peers.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-500">
          No peer agents registered yet. Add a peer above, then click Discover Card to inspect its skills.
        </p>
      ) : (
        <ul className="space-y-3 text-xs">
          {peers.map((peer) => {
            const isBusy = busyPeerId === peer.id;
            const isConfirmingDelete = confirmDeleteId === peer.id;
            return (
              <li key={peer.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-900">{peer.name}</span>
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${STATUS_STYLES[peer.status]}`}>
                        {peer.status}
                      </span>
                      {!peer.enabled && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                          DISABLED
                        </span>
                      )}
                      {peer.hasToken && (
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-medium text-indigo-800">
                          Token set
                        </span>
                      )}
                      {peer.protocolVersion && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                          A2A {peer.protocolVersion}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      {isSafeHttpsUrl(peer.baseUrl) ? (
                        <a
                          href={peer.baseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono text-indigo-600 underline"
                        >
                          {peer.baseUrl}
                        </a>
                      ) : (
                        <code className="font-mono text-slate-700">{peer.baseUrl}</code>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onRefreshPeer(peer.id)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {isBusy ? 'Working...' : 'Discover Card'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setConfirmDeleteId(null);
                        setEditingPeer(peer);
                      }}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      Edit
                    </button>
                    {isConfirmingDelete ? (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            await onDeletePeer(peer);
                            setConfirmDeleteId(null);
                            if (editingPeer?.id === peer.id) {
                              setEditingPeer(null);
                            }
                          }}
                          className="rounded bg-rose-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-600"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(peer.id)}
                        className="rounded border border-rose-200 bg-white px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>

                {peer.lastErrorCode && (
                  <p className="mt-1.5 text-[11px] text-rose-600">
                    Last discovery error: <code className="font-mono">{peer.lastErrorCode}</code>
                  </p>
                )}

                {peer.cardDescription && (
                  <p className="mt-1.5 text-[11px] text-slate-600">{peer.cardDescription}</p>
                )}

                {peer.skills.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-slate-200 pt-2">
                    <p className="text-[11px] font-medium text-slate-700">
                      Discovered Skills ({peer.skills.length}):
                    </p>
                    <ul className="space-y-1">
                      {peer.skills.map((skill) => (
                        <li key={skill.id} className="rounded bg-white px-2 py-1.5 border border-slate-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-800">{skill.name}</span>
                            <span className="font-mono text-[10px] text-slate-500">{skill.id}</span>
                          </div>
                          {skill.description && (
                            <p className="mt-0.5 text-[11px] text-slate-600">{skill.description}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
