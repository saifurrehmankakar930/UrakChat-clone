export type ThemePreference = 'dark' | 'light' | 'system';

export interface AttachmentMetadata {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  charCount?: number;
  truncated?: boolean;
}

export interface AttachmentContext extends AttachmentMetadata {
  text: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
  model?: string;
  attachments?: AttachmentMetadata[];
}

export interface Conversation {
  id: string;
  title: string;
  model?: string;
  systemPrompt?: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface GeminiModelInfo {
  id: string;
  name: string;
  displayName: string;
  description?: string;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
  supportedActions: string[];
  capabilities: string[];
  supportsStreaming: boolean;
  supportsDocumentContext: boolean;
}

export interface ModelsResponse {
  models: GeminiModelInfo[];
  defaultModel: GeminiModelInfo | null;
  configured: boolean;
  warning?: string;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  storage: 'mongodb' | 'file';
  gemini: {
    configured: boolean;
    availableModels: number;
    connected: boolean;
    warning?: string;
  };
}

export interface UserProfile {
  name: string;
  role: string;
}

export interface AppSettings {
  theme: ThemePreference;
  defaultModel: string;
  systemPrompt: string;
  autoGenerateTitles: boolean;
  autoScroll: boolean;
  profile: UserProfile;
}
