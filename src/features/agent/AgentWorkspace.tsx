import { useEffect, useState } from 'react';
import {
  approveTrainingConversation,
  askPeerDirect,
  createMemory,
  createPeer,
  deleteMemory,
  deletePeer,
  exportTrainingJsonl,
  fetchAgentCard,
  fetchAgentTools,
  fetchConversation,
  fetchConversations,
  fetchMemories,
  fetchPeers,
  previewTrainingExport,
  refreshPeer,
  sendAgentChat,
  updatePeer,
} from '../../api/agent';
import { ApiError } from '../../api/client';
import { AgentCardView } from './AgentCardView';
import { CollaborationTimeline } from './CollaborationTimeline';
import { PeerPanel } from './PeerPanel';
import type {
  AgentCard,
  AskPeerResponse,
  ConversationSummary,
  CreatePeerPayload,
  ExportPreview,
  MemoryItem,
  PeerAgent,
  PeerInteraction,
  ToolDefinition,
  ToolTrace,
  UpdatePeerPayload,
} from '../../types/agent';

interface ChatTurn {
  id: string;
  role: 'USER' | 'ASSISTANT';
  text: string;
  traces?: ToolTrace[];
  peerInteractions?: PeerInteraction[];
}

interface AgentWorkspaceProps {
  onTasksMutated: () => void;
}

export function AgentWorkspace({ onTasksMutated }: AgentWorkspaceProps) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [isTainted, setIsTainted] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [allowedPeerIds, setAllowedPeerIds] = useState<string[] | null>(null);

  const [tools, setTools] = useState<ToolDefinition[]>([]);
  const [card, setCard] = useState<AgentCard | null>(null);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [peers, setPeers] = useState<PeerAgent[]>([]);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [peerError, setPeerError] = useState<string | null>(null);
  const [busyPeerId, setBusyPeerId] = useState<string | null>(null);

  const [memoryCategory, setMemoryCategory] = useState('preference');
  const [memoryContent, setMemoryContent] = useState('');
  const [isSavingMemory, setIsSavingMemory] = useState(false);

  const [trainingStatus, setTrainingStatus] = useState<string | null>(null);
  const [trainingPreview, setTrainingPreview] = useState<ExportPreview | null>(null);
  const [exportedJsonl, setExportedJsonl] = useState<string | null>(null);
  const [isTrainingBusy, setIsTrainingBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetchAgentTools(controller.signal),
      fetchAgentCard(controller.signal),
      fetchMemories(controller.signal),
      fetchPeers(controller.signal),
    ])
      .then(([loadedTools, loadedCard, loadedMemories, loadedPeers]) => {
        setTools(loadedTools);
        setCard(loadedCard);
        setMemories(loadedMemories);
        setPeers(loadedPeers);
        setMetaError(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        setMetaError(err instanceof ApiError ? err.message : 'Could not load agent metadata.');
      });
    fetchConversations(controller.signal)
      .then((list) => setConversations(list.filter((c) => c.channel === 'LOCAL_UI')))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  async function handleSelectConversation(id: string) {
    if (!id) {
      setConversationId(null);
      setIsTainted(false);
      setTurns([]);
      setChatError(null);
      return;
    }
    setChatError(null);
    try {
      const view = await fetchConversation(id);
      setConversationId(view.id);
      setIsTainted(Boolean(view.tainted));
      setTurns(
        view.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.content,
          traces: m.traces,
        })),
      );
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : 'Could not load conversation.');
    }
  }

  function toggleAllowedPeer(peerId: string, readyPeers: PeerAgent[]) {
    setAllowedPeerIds((prev) => {
      const current = prev ?? readyPeers.map((p) => p.id);
      const next = current.includes(peerId)
        ? current.filter((id) => id !== peerId)
        : [...current, peerId];
      return next.length === readyPeers.length ? null : next;
    });
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) {
      if (!trimmed) {
        setChatError('Please enter a message for the agent.');
      }
      return;
    }

    setIsSending(true);
    setChatError(null);
    try {
      const response = await sendAgentChat({
        conversationId,
        message: trimmed,
        ...(allowedPeerIds !== null ? { allowedPeerIds } : {}),
      });
      setConversationId(response.conversationId);
      if (response.tainted) {
        setIsTainted(true);
      }
      setTurns((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'USER', text: trimmed },
        {
          id: `a-${Date.now()}`,
          role: 'ASSISTANT',
          text: response.reply,
          traces: response.traces,
          peerInteractions: response.peerInteractions,
        },
      ]);
      setInput('');

      if (response.traces.some((t) => t.name.startsWith('task_') && t.outcome === 'OK')) {
        onTasksMutated();
      }
      fetchMemories().then(setMemories).catch(() => {});
      fetchConversations()
        .then((list) => setConversations(list.filter((c) => c.channel === 'LOCAL_UI')))
        .catch(() => {});
      if (response.traces.some((t) => t.name === 'a2a_discover_peer' && t.outcome === 'OK')) {
        fetchPeers().then(setPeers).catch(() => {});
      }
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : 'Failed to reach Personal Agent.');
    } finally {
      setIsSending(false);
    }
  }

  async function handleAddMemory(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = memoryContent.trim();
    if (!trimmed || isSavingMemory) {
      return;
    }
    setIsSavingMemory(true);
    setMetaError(null);
    try {
      const created = await createMemory({
        category: memoryCategory.trim() || 'general',
        content: trimmed,
      });
      setMemories((prev) => [created, ...prev]);
      setMemoryContent('');
    } catch (err) {
      setMetaError(err instanceof ApiError ? err.message : 'Could not save memory.');
    } finally {
      setIsSavingMemory(false);
    }
  }

  async function handleDeleteMemory(id: string) {
    setMetaError(null);
    try {
      await deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setMetaError(err instanceof ApiError ? err.message : 'Could not delete memory.');
    }
  }

  async function handleCreatePeer(payload: CreatePeerPayload) {
    setPeerError(null);
    const created = await createPeer(payload);
    setPeers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
  }

  async function handleUpdatePeer(id: string, payload: UpdatePeerPayload) {
    setPeerError(null);
    const updated = await updatePeer(id, payload);
    setPeers((prev) =>
      prev.map((p) => (p.id === id ? updated : p)).sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  async function handleRefreshPeer(id: string) {
    setBusyPeerId(id);
    setPeerError(null);
    try {
      const updated = await refreshPeer(id);
      setPeers((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (err) {
      setPeerError(err instanceof ApiError ? err.message : 'Could not discover peer Agent Card.');
      fetchPeers().then(setPeers).catch(() => {});
    } finally {
      setBusyPeerId(null);
    }
  }

  async function handleDeletePeer(peer: PeerAgent) {
    setBusyPeerId(peer.id);
    setPeerError(null);
    try {
      await deletePeer(peer.id, peer.version);
      setPeers((prev) => prev.filter((p) => p.id !== peer.id));
    } catch (err) {
      setPeerError(err instanceof ApiError ? err.message : 'Could not delete peer agent.');
    } finally {
      setBusyPeerId(null);
    }
  }

  async function handleAskPeer(id: string, message: string): Promise<AskPeerResponse> {
    setPeerError(null);
    try {
      return await askPeerDirect(id, { message });
    } catch (err) {
      setPeerError(err instanceof ApiError ? err.message : 'Failed to ask peer agent.');
      throw err;
    }
  }

  async function handleApproveForTraining() {
    if (!conversationId || isTrainingBusy) {
      return;
    }
    setIsTrainingBusy(true);
    setTrainingStatus(null);
    try {
      const view = await approveTrainingConversation(conversationId);
      setTrainingStatus(view.eligible ? `Approved session ${view.conversationId}` : 'Session marked ineligible');
    } catch (err) {
      setTrainingStatus(err instanceof ApiError ? err.message : 'Could not approve conversation.');
    } finally {
      setIsTrainingBusy(false);
    }
  }

  async function handlePreviewTraining() {
    if (isTrainingBusy) {
      return;
    }
    setIsTrainingBusy(true);
    setTrainingStatus(null);
    try {
      const preview = await previewTrainingExport({ limit: 100 });
      setTrainingPreview(preview);
    } catch (err) {
      setTrainingStatus(err instanceof ApiError ? err.message : 'Could not preview training export.');
    } finally {
      setIsTrainingBusy(false);
    }
  }

  async function handleExportTraining() {
    if (isTrainingBusy) {
      return;
    }
    setIsTrainingBusy(true);
    setTrainingStatus(null);
    try {
      const result = await exportTrainingJsonl({ limit: 100 });
      setExportedJsonl(result.jsonl);
      setTrainingStatus(`Exported ${result.acceptedCount} Vertex SFT example(s).`);
    } catch (err) {
      setTrainingStatus(err instanceof ApiError ? err.message : 'Could not export training JSONL.');
    } finally {
      setIsTrainingBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">Personal Agent Chat</h2>
              {isTainted && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                  Tainted (peer data in session)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {conversationId ? `Session: ${conversationId}` : 'New conversation'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {conversations.length > 0 && (
              <select
                aria-label="Recent conversations"
                value={conversationId ?? ''}
                onChange={(e) => void handleSelectConversation(e.target.value)}
                className="max-w-48 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
              >
                <option value="">New conversation</option>
                {conversations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            {turns.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setConversationId(null);
                  setIsTainted(false);
                  setTurns([]);
                  setChatError(null);
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                New Chat
              </button>
            )}
          </div>
        </div>

        {peers.some((p) => p.enabled && p.status === 'READY') && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
            <span className="font-medium text-slate-600">Connected peers for this chat:</span>
            {peers
              .filter((p) => p.enabled && p.status === 'READY')
              .map((peer, _, readyPeers) => {
                const checked = allowedPeerIds === null || allowedPeerIds.includes(peer.id);
                return (
                  <label
                    key={peer.id}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAllowedPeer(peer.id, readyPeers)}
                      className="rounded border-slate-300"
                    />
                    <span>Allow {peer.name}</span>
                  </label>
                );
              })}
          </div>
        )}

        <div className="mb-4 max-h-96 space-y-3 overflow-y-auto rounded-lg border border-slate-100 bg-slate-50 p-3">
          {turns.length === 0 ? (
            <p className="text-sm text-slate-500">
              Ask your agent anything — e.g. &ldquo;List connected peer agents and their skills&rdquo; or &ldquo;Ask the Weather Agent for today&rsquo;s forecast&rdquo;.
            </p>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={`rounded-lg p-3 text-sm ${
                  turn.role === 'USER'
                    ? 'ml-8 bg-slate-900 text-white'
                    : 'mr-8 border border-slate-200 bg-white text-slate-800'
                }`}
              >
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide opacity-70">
                  {turn.role === 'USER' ? 'You' : 'Personal Agent'}
                </div>
                <p className="whitespace-pre-wrap">{turn.text}</p>
                {turn.peerInteractions && turn.peerInteractions.length > 0 && (
                  <CollaborationTimeline interactions={turn.peerInteractions} />
                )}
                {turn.traces && turn.traces.length > 0 && (
                  <div className="mt-2 space-y-1 border-t border-slate-100 pt-2">
                    <p className="text-[11px] font-medium text-slate-500">Tools executed:</p>
                    {turn.traces.map((trace, idx) => (
                      <div
                        key={`${turn.id}-trace-${idx}`}
                        className="rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700"
                      >
                        {trace.name}({trace.argsSummary}) → {trace.outcome}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {chatError && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {chatError}
          </div>
        )}

        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message your personal agent..."
            aria-label="Agent message"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSending}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {isSending ? 'Thinking...' : 'Send'}
          </button>
        </form>
      </section>

      <PeerPanel
        peers={peers}
        busyPeerId={busyPeerId}
        actionError={peerError}
        onCreatePeer={handleCreatePeer}
        onUpdatePeer={handleUpdatePeer}
        onRefreshPeer={handleRefreshPeer}
        onDeletePeer={handleDeletePeer}
        onAskPeer={handleAskPeer}
      />
      </div>

      <aside className="space-y-6 lg:col-span-5">
        {metaError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {metaError}
          </div>
        )}

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-2 text-base font-semibold text-slate-900">
            Registered Skills &amp; Tools ({tools.length})
          </h2>
          <ul className="space-y-2 text-xs">
            {tools.map((tool) => (
              <li key={tool.name} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-slate-900">{tool.name}</span>
                  <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {tool.risk}
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{tool.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <AgentCardView card={card} />

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Personal Memory ({memories.length})
          </h2>
          <form onSubmit={handleAddMemory} className="mb-3 flex gap-2">
            <input
              type="text"
              value={memoryCategory}
              onChange={(e) => setMemoryCategory(e.target.value)}
              placeholder="Category"
              aria-label="Memory category"
              className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
            />
            <input
              type="text"
              value={memoryContent}
              onChange={(e) => setMemoryContent(e.target.value)}
              placeholder="Fact or preference..."
              aria-label="Memory content"
              className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={isSavingMemory}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              Save
            </button>
          </form>
          <ul className="space-y-2 text-xs">
            {memories.map((mem) => (
              <li
                key={mem.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2"
              >
                <div>
                  <span className="mr-1.5 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                    {mem.category}
                  </span>
                  {mem.source && (
                    <span
                      className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        mem.source === 'AUTO'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {mem.source}
                    </span>
                  )}
                  <span className="text-slate-800">{mem.content}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteMemory(mem.id)}
                  className="text-rose-600 hover:underline"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 text-base font-semibold text-slate-900">
            Vertex AI SFT Dataset
          </h2>
          <p className="mb-3 text-xs text-slate-500">
            Curate untainted local sessions and export strict JSONL for Vertex AI Supervised Fine-Tuning.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!conversationId || isTrainingBusy}
              onClick={handleApproveForTraining}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Approve Session
            </button>
            <button
              type="button"
              disabled={isTrainingBusy}
              onClick={handlePreviewTraining}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Preview Export
            </button>
            <button
              type="button"
              disabled={isTrainingBusy}
              onClick={handleExportTraining}
              className="rounded bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Export JSONL
            </button>
          </div>
          {trainingStatus && (
            <p className="mt-2 text-xs text-slate-700">{trainingStatus}</p>
          )}
          {trainingPreview && (
            <div className="mt-2 rounded border border-slate-200 bg-slate-50 p-2 text-xs text-slate-700">
              Accepted: {trainingPreview.acceptedCount} · Rejected: {trainingPreview.rejectedCount} · Bytes: {trainingPreview.estimatedBytes}
            </div>
          )}
          {exportedJsonl !== null && (
            <pre className="mt-2 max-h-40 overflow-auto rounded bg-slate-900 p-2 text-[11px] text-slate-100">
              {exportedJsonl || '(empty dataset)'}
            </pre>
          )}
        </section>
      </aside>
    </div>
  );
}
