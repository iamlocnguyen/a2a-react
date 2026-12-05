export type ToolRisk = 'READ' | 'WRITE' | 'DESTRUCTIVE' | 'DELEGATE';

export interface ToolTrace {
  name: string;
  argsSummary: string;
  outcome: string;
}

export interface ChatResponse {
  conversationId: string;
  status: string;
  reply: string;
  traces: ToolTrace[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
  skillId: string;
  skillName: string;
  risk: ToolRisk;
  localOnly?: boolean;
}

export interface AgentCardSkill {
  id: string;
  name: string;
  description: string;
  tags: string[];
}

export interface AgentInterface {
  url: string;
  protocolBinding: string;
  protocolVersion: string;
}

export interface AgentCard {
  name: string;
  description: string;
  url: string;
  version: string;
  protocolVersion: string;
  capabilities: {
    streaming: boolean;
    pushNotifications: boolean;
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: AgentCardSkill[];
  supportedInterfaces?: AgentInterface[];
}

export interface MemoryItem {
  id: string;
  category: string;
  content: string;
  source?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CurationView {
  conversationId: string;
  contentHash: string;
  approvedAt: string;
  eligible: boolean;
}

export interface ExportPreview {
  acceptedCount: number;
  rejectedCount: number;
  rejectionReasons: Record<string, number>;
  estimatedBytes: number;
  truncatedByLimit: boolean;
}

export type PeerStatus = 'NEVER_SYNCED' | 'READY' | 'ERROR';

export interface PeerSkill {
  id: string;
  name: string;
  description: string;
  tags: string[];
}

export interface PeerAgent {
  id: string;
  version: number;
  name: string;
  baseUrl: string;
  rpcUrl: string | null;
  protocolVersion: string | null;
  status: PeerStatus;
  enabled: boolean;
  hasToken: boolean;
  lastErrorCode: string | null;
  lastSyncAttemptAt: string | null;
  lastSyncedAt: string | null;
  cardName: string | null;
  cardDescription: string | null;
  skills: PeerSkill[];
}

export interface CreatePeerPayload {
  name: string;
  baseUrl: string;
  bearerToken?: string;
  enabled: boolean;
}

export interface UpdatePeerPayload {
  version: number;
  name: string;
  baseUrl: string;
  bearerToken?: string;
  clearToken?: boolean;
  enabled: boolean;
}

export interface AskPeerPayload {
  message: string;
  contextId?: string;
}

export interface AskPeerResponse {
  peerId: string;
  text: string;
  contextId: string | null;
  state: string;
  protocolVersion: string;
  truncated: boolean;
  untrusted: boolean;
}
