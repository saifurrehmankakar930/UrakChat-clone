import type {
  AttachmentContext,
  Conversation,
  HealthResponse,
  ModelsResponse,
} from '../types/chat';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      (data && typeof data.error === 'string' && data.error) ||
      `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const res = await fetch('/api/health');
  return parseJsonOrThrow<HealthResponse>(res);
}

export async function fetchModels(refresh = false): Promise<ModelsResponse> {
  const url = refresh ? '/api/models?refresh=true' : '/api/models';
  const res = await fetch(url);
  return parseJsonOrThrow<ModelsResponse>(res);
}

export async function fetchConversations(): Promise<Conversation[]> {
  const res = await fetch('/api/conversations');
  const data = await parseJsonOrThrow<{ conversations: Conversation[] }>(res);
  return data.conversations;
}

export async function createConversation(input?: {
  title?: string;
  model?: string;
  systemPrompt?: string;
}): Promise<Conversation> {
  const res = await fetch('/api/conversations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input ?? {}),
  });
  const data = await parseJsonOrThrow<{ conversation: Conversation }>(res);
  return data.conversation;
}

export async function updateConversation(
  id: string,
  patch: {
    title?: string;
    model?: string;
    systemPrompt?: string;
    clear?: boolean;
  },
): Promise<Conversation> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await parseJsonOrThrow<{ conversation: Conversation }>(res);
  return data.conversation;
}

export async function deleteConversation(id: string): Promise<void> {
  const res = await fetch(`/api/conversations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  await parseJsonOrThrow<{ deleted: boolean }>(res);
}

export async function clearAllConversations(): Promise<number> {
  const res = await fetch('/api/conversations', {
    method: 'DELETE',
  });
  const data = await parseJsonOrThrow<{ cleared: boolean; deletedCount: number }>(
    res,
  );
  return data.deletedCount;
}

export async function uploadDocument(file: File): Promise<AttachmentContext> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });
  const data = await parseJsonOrThrow<{ attachment: AttachmentContext }>(res);
  return data.attachment;
}

export interface StreamChatParams {
  conversationId?: string;
  message?: string;
  editMessageId?: string;
  regenerateFromMessageId?: string;
  model?: string;
  systemPrompt?: string;
  autoTitle?: boolean;
  attachments?: AttachmentContext[];
  signal: AbortSignal;
  onConversationInit?: (data: {
    conversationId: string;
    messages: Conversation['messages'];
    title: string;
  }) => void;
  onMeta?: (meta: { model: string; streaming: boolean }) => void;
  onToken: (token: string) => void;
  onDone: (data: { conversation: Conversation }) => void;
}

export async function streamChat(params: StreamChatParams): Promise<void> {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      conversationId: params.conversationId,
      message: params.message,
      editMessageId: params.editMessageId,
      regenerateFromMessageId: params.regenerateFromMessageId,
      model: params.model,
      systemPrompt: params.systemPrompt,
      autoTitle: params.autoTitle,
      attachments: params.attachments,
    }),
    signal: params.signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      (data && typeof data.error === 'string' && data.error) ||
        `Chat request failed (${res.status})`,
    );
  }

  if (!res.body) {
    throw new Error('No response stream received from server.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const processEventBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const payload = JSON.parse(dataLines.join('\n'));

    if (eventName === 'conversation') {
      params.onConversationInit?.(payload);
    } else if (eventName === 'meta') {
      params.onMeta?.(payload);
    } else if (eventName === 'token') {
      if (typeof payload.token === 'string') {
        params.onToken(payload.token);
      }
    } else if (eventName === 'done') {
      params.onDone(payload);
    } else if (eventName === 'error') {
      throw new Error(payload.message || 'Streaming error occurred.');
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let separatorIndex = buffer.indexOf('\n\n');
    while (separatorIndex !== -1) {
      const block = buffer.slice(0, separatorIndex);
      buffer = buffer.slice(separatorIndex + 2);
      if (block.trim()) {
        processEventBlock(block);
      }
      separatorIndex = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processEventBlock(buffer);
  }
}
