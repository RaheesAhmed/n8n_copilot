export type NodeOnError =
  | "continueRegularOutput"
  | "continueErrorOutput"
  | "stopWorkflow";

export interface N8nNode {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, unknown>;
  continueOnFail?: boolean;
  onError?: NodeOnError;
  credentials?: Record<string, { id: string; name: string }>;
  disabled?: boolean;
  notes?: string;
}

export interface N8nConnection {
  node: string;
  type: "main" | "ai_languageModel" | "ai_memory" | "ai_tool";
  index: number;
}

export interface N8nWorkflow {
  name: string;
  nodes: N8nNode[];
  connections: Record<string, { main?: N8nConnection[][] }>;
  active: boolean;
  settings: {
    executionOrder: "v1";
    saveManualExecutions?: boolean;
    callerPolicy?: string;
  };
  tags?: string[];
}

export type Provider = "ollama" | "openai" | "anthropic" | "groq";

export interface ModelConfig {
  provider: Provider;
  model: string;
  baseUrl?: string;
  temperature?: number;
}

export interface NodeInfo {
  type: string;
  desc: string;
  typeVersion: number;
}

export interface MemoryIndex {
  topics: string[];
  projectContext: string;
  feedbackSummary: string[];
  lastUpdated: string;
}

export interface FeedbackEntry {
  snippet: string;
  liked: boolean;
  note?: string;
  timestamp: string;
}

export interface Todo {
  idx: number;
  task: string;
  status: "pending" | "in_progress" | "done";
}
