export type MessageRole = 'user' | 'assistant' | 'system';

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
  role: MessageRole;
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
