export type ToolRisk = 'READ' | 'WRITE' | 'DESTRUCTIVE' | 'DELEGATE';

export interface ToolTrace {
  name: string;
  argsSummary: string;
  outcome: string;
}

export interface PeerInteraction {
  peerId: string;
  peerName: string;
  requestSummary: string;
  replyText: string;
  state: string;
  errorCode: string | null;
  untrusted: boolean;
  truncated: boolean;
}

export interface ChatResponse {
  conversationId: string;
  status: string;
  reply: string;
  traces: ToolTrace[];
  tainted?: boolean;
  peerInteractions?: PeerInteraction[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  channel: 'LOCAL_UI' | 'A2A';
  tainted: boolean;
  updatedAt: string;
}

export interface ConversationMessageView {
  id: string;
  role: 'USER' | 'ASSISTANT';
  content: string;
  traces: ToolTrace[];
  createdAt: string;
}

export interface ConversationView {
  id: string;
  title: string;
  channel: 'LOCAL_UI' | 'A2A';
  tainted: boolean;
  updatedAt: string;
  messages: ConversationMessageView[];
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

export type PeerCategory =
  | 'general'
  | 'learning'
  | 'developer-tools'
  | 'research'
  | 'productivity'
  | 'directory'
  | 'other';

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
  category?: PeerCategory | string;
  tags?: string[];
}

export interface CreatePeerPayload {
  name: string;
  baseUrl: string;
  bearerToken?: string;
  enabled: boolean;
  category?: PeerCategory | string;
  tags?: string[];
}

export interface UpdatePeerPayload {
  version: number;
  name: string;
  baseUrl: string;
  bearerToken?: string;
  clearToken?: boolean;
  enabled: boolean;
  category?: PeerCategory | string;
  tags?: string[];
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
