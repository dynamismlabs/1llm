// OpenRouter-compatible Chat Completion types
export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  max_completion_tokens?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stop?: string | string[];
  stream?: boolean;
  response_format?: { type: "text" | "json_object" | "json_schema"; json_schema?: object };
  tools?: Tool[];
  tool_choice?: "auto" | "required" | "none" | { type: "function"; function: { name: string } };
  seed?: number;
  user?: string;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | ContentPart[];
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

export interface ContentPart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string; detail?: "auto" | "low" | "high" };
}

export interface Tool {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters?: object;
  };
}

export interface ToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

export interface ChatCompletionResponse {
  id: string;
  object: "chat.completion";
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
  usage: UsageInfo;
}

export interface ChatCompletionChoice {
  index: number;
  message: {
    role: "assistant";
    content: string | null;
    tool_calls?: ToolCall[];
    refusal?: string | null;
  };
  finish_reason: "stop" | "tool_calls" | "length" | "content_filter" | "error" | null;
}

export interface ChatCompletionChunk {
  id: string;
  object: "chat.completion.chunk";
  created: number;
  model: string;
  choices: {
    index: number;
    delta: {
      role?: "assistant";
      content?: string | null;
      tool_calls?: ToolCall[];
    };
    finish_reason: string | null;
  }[];
  usage?: UsageInfo | null;
}

export interface UsageInfo {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

// Models endpoint types
export interface ModelInfo {
  id: string;
  name: string;
  created: number;
  description: string;
  context_length: number;
  pricing: {
    prompt: string;
    completion: string;
  };
  architecture: {
    tokenizer: string;
    input_modalities: string[];
    output_modalities: string[];
  };
  top_provider: {
    context_length: number;
    max_completion_tokens: number;
  };
}

export interface ModelsListResponse {
  data: ModelInfo[];
}

// Dashboard / Usage types
export interface UsageSummary {
  totalTokens: number;
  monthlyCost: number;
  storedKeysCount: number;
  connectedAppsCount: number;
  tokensDelta: number; // percentage change
  costDelta: number;
  keysDelta: number;
  appsDelta: number;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  appName: string | null;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cost: string;
  status: string;
}

export interface ActivityLogResponse {
  entries: ActivityLogEntry[];
  total: number;
  page: number;
  pageSize: number;
}

// Billing types
export interface BillingSummary {
  totalAmount: number;
  cycleStart: string;
  cycleEnd: string;
  breakdown: { provider: string; amount: number }[];
  freeTokensUsed: number;
  freeTokensLimit: number;
  hasPaymentMethod: boolean;
}

export interface Invoice {
  id: string;
  date: string;
  amount: number;
  status: string;
  pdfUrl?: string;
}

// Key management types
export interface MaskedProviderKey {
  id: string;
  provider: string;
  nickname: string;
  maskedKey: string;
  status: string;
  lastVerifiedAt: string | null;
  createdAt: string;
}

export interface MaskedApiKey {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

// Connected apps types
export interface ConnectedApp {
  id: string;
  name: string;
  logoUrl: string | null;
  providers: string[];
  connectedAt: string;
  tokensUsed: number;
  status: "active" | "revoked";
}

// Developer apps types
export interface DeveloperApp {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  redirectUris: string[];
  clientType: string;
  connectedUsersCount: number;
  totalTokenVolume: number;
  createdAt: string;
}
