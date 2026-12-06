import { ApiError, requestJson } from './client';
import type {
  AgentCard,
  AskPeerPayload,
  AskPeerResponse,
  ChatResponse,
  ConversationSummary,
  ConversationView,
  CreatePeerPayload,
  CurationView,
  ExportPreview,
  MemoryItem,
  PeerAgent,
  ToolDefinition,
  UpdatePeerPayload,
} from '../types/agent';

export function sendAgentChat(payload: {
  conversationId?: string | null;
  message: string;
  allowedPeerIds?: string[];
}): Promise<ChatResponse> {
  return requestJson<ChatResponse>('/api/agent/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
  return requestJson<ConversationSummary[]>('/api/agent/conversations', { signal });
}

export function fetchConversation(id: string, signal?: AbortSignal): Promise<ConversationView> {
  return requestJson<ConversationView>(`/api/agent/conversations/${encodeURIComponent(id)}`, {
    signal,
  });
}

export function fetchAgentTools(signal?: AbortSignal): Promise<ToolDefinition[]> {
  return requestJson<ToolDefinition[]>('/api/agent/tools', { signal });
}

export function fetchAgentCard(signal?: AbortSignal): Promise<AgentCard> {
  return requestJson<AgentCard>('/api/agent/card', { signal });
}

export function fetchMemories(signal?: AbortSignal): Promise<MemoryItem[]> {
  return requestJson<MemoryItem[]>('/api/agent/memories', { signal });
}

export function createMemory(payload: {
  category?: string;
  content: string;
}): Promise<MemoryItem> {
  return requestJson<MemoryItem>('/api/agent/memories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function deleteMemory(id: string): Promise<void> {
  return requestJson<void>(`/api/agent/memories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fetchPeers(signal?: AbortSignal): Promise<PeerAgent[]> {
  return requestJson<PeerAgent[]>('/api/agent/peers', { signal });
}

export function createPeer(payload: CreatePeerPayload): Promise<PeerAgent> {
  return requestJson<PeerAgent>('/api/agent/peers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePeer(id: string, payload: UpdatePeerPayload): Promise<PeerAgent> {
  return requestJson<PeerAgent>(`/api/agent/peers/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export function deletePeer(id: string, version: number): Promise<void> {
  const params = new URLSearchParams({ version: String(version) });
  return requestJson<void>(`/api/agent/peers/${encodeURIComponent(id)}?${params.toString()}`, {
    method: 'DELETE',
  });
}

export function refreshPeer(id: string): Promise<PeerAgent> {
  return requestJson<PeerAgent>(`/api/agent/peers/${encodeURIComponent(id)}/refresh`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function askPeerDirect(id: string, payload: AskPeerPayload): Promise<AskPeerResponse> {
  return requestJson<AskPeerResponse>(`/api/agent/peers/${encodeURIComponent(id)}/ask`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function approveTrainingConversation(conversationId: string): Promise<CurationView> {
  return requestJson<CurationView>(
    `/api/agent/training/curations/${encodeURIComponent(conversationId)}`,
    { method: 'PUT' },
  );
}

export function previewTrainingExport(payload: {
  systemInstruction?: string;
  limit?: number;
}): Promise<ExportPreview> {
  return requestJson<ExportPreview>('/api/agent/training/exports/preview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function exportTrainingJsonl(payload: {
  systemInstruction?: string;
  limit?: number;
}): Promise<{ jsonl: string; acceptedCount: number }> {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}/api/agent/training/exports`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    let title = 'Export Failed';
    let message = `Request failed (${response.status}).`;
    try {
      const problem = (await response.json()) as { detail?: string; title?: string };
      title = problem.title || title;
      message = problem.detail || problem.title || message;
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(response.status, title, message);
  }
  const jsonl = await response.text();
  const acceptedCount = Number(response.headers.get('X-Export-Accepted') ?? '0');
  return { jsonl, acceptedCount };
}
