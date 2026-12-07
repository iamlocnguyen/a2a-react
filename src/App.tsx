import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: number;
  sessionId: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  createdAt: string;
}

interface SendMessageResponse {
  session: ChatSession;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
}

interface ProblemDetail {
  title?: string;
  detail?: string;
  errors?: Array<{ field: string; message: string }>;
}

async function parseError(response: Response): Promise<string> {
  try {
    const problem = (await response.json()) as ProblemDetail;
    if (problem.errors && problem.errors.length > 0) {
      return problem.errors.map((e) => `${e.field}: ${e.message}`).join(' • ');
    }
    return problem.detail || problem.title || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

export default function App() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [creatingSession, setCreatingSession] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/chat/sessions', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(await parseError(res));
        return (await res.json()) as ChatSession[];
      })
      .then((data) => {
        setSessions(data);
        if (data.length > 0) {
          setActiveSessionId(data[0].id);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Không tải được danh sách phiên chat.');
      })
      .finally(() => setLoadingSessions(false));

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!activeSessionId) {
      return;
    }
    const controller = new AbortController();
    fetch(`/api/chat/sessions/${activeSessionId}/messages`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(await parseError(res));
        return (await res.json()) as ChatMessage[];
      })
      .then((data) => {
        setMessages(data);
        setError(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Không tải được tin nhắn.');
      })
      .finally(() => setLoadingMessages(false));

    return () => controller.abort();
  }, [activeSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages]);

  async function handleCreateSession() {
    if (creatingSession) return;
    setCreatingSession(true);
    setError(null);
    try {
      const res = await fetch('/api/chat/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error(await parseError(res));
      const created = (await res.json()) as ChatSession;
      setSessions((prev) => [created, ...prev]);
      setActiveSessionId(created.id);
      setMessages([]);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tạo được phiên chat mới.');
    } finally {
      setCreatingSession(false);
    }
  }

  async function handleDeleteSession(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/chat/sessions/${id}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) throw new Error(await parseError(res));
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== id);
        if (activeSessionId === id) {
          setActiveSessionId(remaining.length > 0 ? remaining[0].id : null);
        }
        return remaining;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không xoá được phiên chat.');
    }
  }

  async function submitMessage() {
    if (!activeSessionId || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/chat/sessions/${activeSessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });
      if (!res.ok) throw new Error(await parseError(res));
      const data = (await res.json()) as SendMessageResponse;
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
      setSessions((prev) => [data.session, ...prev.filter((s) => s.id !== data.session.id)]);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gửi tin nhắn thất bại.');
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitMessage();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void submitMessage();
    }
  }

  return (
    <div className="flex h-screen bg-slate-50 text-slate-900">
      <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h1 className="text-lg font-bold tracking-tight text-slate-900">a2a-react</h1>
          <button
            type="button"
            onClick={handleCreateSession}
            disabled={creatingSession}
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {creatingSession ? 'Đang tạo...' : '+ Phiên mới'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {loadingSessions ? (
            <p className="px-2 py-4 text-center text-xs text-slate-500">Đang tải phiên chat...</p>
          ) : sessions.length === 0 ? (
            <p className="px-2 py-4 text-center text-xs text-slate-500">
              Chưa có phiên chat nào.
            </p>
          ) : (
            <ul className="space-y-1">
              {sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                return (
                  <li
                    key={session.id}
                    className={`group flex items-center justify-between rounded-lg px-2 py-1.5 text-sm transition ${
                      isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (session.id !== activeSessionId) {
                          setLoadingMessages(true);
                          setMessages([]);
                          setActiveSessionId(session.id);
                        }
                      }}
                      className="flex-1 truncate text-left font-medium"
                      title={session.title}
                    >
                      {session.title}
                    </button>
                    <button
                      type="button"
                      aria-label={`Xoá phiên ${session.title}`}
                      onClick={() => void handleDeleteSession(session.id)}
                      className={`ml-2 rounded px-1.5 py-0.5 text-xs ${
                        isActive
                          ? 'text-slate-300 hover:bg-slate-700 hover:text-white'
                          : 'text-slate-400 hover:bg-slate-200 hover:text-slate-800'
                      }`}
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      <main className="flex flex-1 flex-col">
        {error && (
          <div
            role="alert"
            className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {!activeSession ? (
          <div className="grid flex-1 place-items-center p-6">
            <div className="max-w-sm text-center">
              <h2 className="text-xl font-semibold text-slate-900">Bắt đầu phiên chat mới</h2>
              <p className="mt-2 text-sm text-slate-500">
                Tạo một phiên chat mới để gửi tin nhắn và lưu lịch sử trực tiếp trên PostgreSQL.
              </p>
              <button
                type="button"
                onClick={handleCreateSession}
                disabled={creatingSession}
                className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {creatingSession ? 'Đang tạo phiên...' : 'Tạo phiên chat mới'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <header className="border-b border-slate-200 bg-white px-6 py-3">
              <h2 className="truncate text-base font-semibold text-slate-900">
                {activeSession.title}
              </h2>
            </header>

            <section className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
              {loadingMessages ? (
                <p className="text-center text-sm text-slate-500">Đang tải tin nhắn...</p>
              ) : messages.length === 0 ? (
                <p className="text-center text-sm text-slate-400">
                  Hãy gửi tin nhắn đầu tiên trong phiên này.
                </p>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-xl whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.role === 'USER'
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </section>

            <form
              onSubmit={handleFormSubmit}
              className="border-t border-slate-200 bg-white p-4"
            >
              <div className="mx-auto flex max-w-3xl gap-2">
                <textarea
                  aria-label="Nhập tin nhắn"
                  rows={2}
                  maxLength={4000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Nhập tin nhắn... (Enter để gửi, Shift+Enter xuống dòng)"
                  className="flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="self-end rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sending ? 'Đang gửi...' : 'Gửi'}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
