import { requestJson } from './client';
import type {
  AgentCard,
  ChatResponse,
  CreatePeerPayload,
  MemoryItem,
  PeerAgent,
  ToolDefinition,
  UpdatePeerPayload,
} from '../types/agent';

export function sendAgentChat(payload: {
  conversationId?: string | null;
  message: string;
}): Promise<ChatResponse> {
  return requestJson<ChatResponse>('/api/agent/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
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
