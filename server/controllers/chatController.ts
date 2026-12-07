import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  GeminiServiceError,
  generateConversationTitle,
  streamGeminiChat,
} from '../services/geminiService.ts';
import { getStore } from '../storage/store.ts';
import type {
  AttachmentContext,
  AttachmentMetadata,
  ChatMessage,
  Conversation,
} from '../types.ts';
import {
  MAX_EXTRACTED_CHARS,
  MAX_FILE_SIZE_BYTES,
} from './uploadController.ts';

const attachmentSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(255),
  size: z.number().int().nonnegative().max(MAX_FILE_SIZE_BYTES),
  mimeType: z.string().min(1).max(120),
  charCount: z.number().int().nonnegative().optional(),
  text: z.string().min(1).max(MAX_EXTRACTED_CHARS + 500),
  truncated: z.boolean().optional(),
});

const chatRequestSchema = z.object({
  conversationId: z.string().min(1).max(120).optional(),
  message: z.string().max(32_000).optional(),
  editMessageId: z.string().min(1).max(120).optional(),
  regenerateFromMessageId: z.string().min(1).max(120).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  systemPrompt: z.string().max(4000).optional(),
  autoTitle: z.boolean().optional(),
  attachments: z.array(attachmentSchema).max(5).optional(),
});

function toAttachmentMetadata(
  attachments?: AttachmentContext[],
): AttachmentMetadata[] | undefined {
  if (!attachments || attachments.length === 0) {
    return undefined;
  }
  return attachments.map((att) => ({
    id: att.id,
    name: att.name,
    size: att.size,
    mimeType: att.mimeType,
    charCount: att.charCount ?? att.text.length,
    truncated: att.truncated,
  }));
}

function sendSseEvent(res: Response, event: string, data: unknown) {
  if (res.writableEnded) return;
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function handleChatStream(req: Request, res: Response) {
  const parsed = chatRequestSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat request payload.' });
    return;
  }

  const {
    conversationId,
    message,
    editMessageId,
    regenerateFromMessageId,
    model,
    systemPrompt,
    autoTitle = true,
    attachments,
  } = parsed.data;

  const store = await getStore();
  let conversation: Conversation | null = conversationId
    ? await store.get(conversationId)
    : null;

  if (!conversation) {
    conversation = await store.create({ model, systemPrompt });
  }

  const workingMessages = [...conversation.messages];
  const attachmentMetadata = toAttachmentMetadata(attachments);

  if (editMessageId) {
    const idx = workingMessages.findIndex((m) => m.id === editMessageId);
    if (idx === -1) {
      res.status(404).json({ error: 'Message to edit was not found.' });
      return;
    }
    if (workingMessages[idx].role !== 'user') {
      res.status(400).json({ error: 'Only user messages can be edited.' });
      return;
    }
    const nextContent = message?.trim();
    if (!nextContent) {
      res.status(400).json({ error: 'Edited message cannot be empty.' });
      return;
    }
    workingMessages[idx] = {
      ...workingMessages[idx],
      content: nextContent,
      ...(attachmentMetadata ? { attachments: attachmentMetadata } : {}),
    };
    workingMessages.splice(idx + 1);
  } else if (regenerateFromMessageId) {
    const idx = workingMessages.findIndex(
      (m) => m.id === regenerateFromMessageId,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Message to regenerate was not found.' });
      return;
    }
    if (workingMessages[idx].role === 'assistant') {
      workingMessages.splice(idx);
    } else {
      workingMessages.splice(idx + 1);
    }
  } else {
    const trimmed = message?.trim() ?? '';
    if (!trimmed && (!attachments || attachments.length === 0)) {
      res.status(400).json({
        error: 'Please enter a message or attach a document before sending.',
      });
      return;
    }
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content:
        trimmed || 'Please summarize and analyze the attached document.',
      createdAt: new Date().toISOString(),
      ...(attachmentMetadata ? { attachments: attachmentMetadata } : {}),
    };
    workingMessages.push(userMessage);
  }

  if (workingMessages.length === 0) {
    res
      .status(400)
      .json({ error: 'No prompt available to generate a response.' });
    return;
  }

  // Persist user message immediately (only lightweight attachment metadata stored)
  conversation = await store.save({
    ...conversation,
    model: model ?? conversation.model,
    systemPrompt: systemPrompt ?? conversation.systemPrompt,
    messages: workingMessages,
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const abortController = new AbortController();
  req.on('close', () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  });

  let streamedText = '';
  let activeModel = model ?? conversation.model ?? '';

  try {
    sendSseEvent(res, 'conversation', {
      conversationId: conversation.id,
      messages: conversation.messages,
      title: conversation.title,
    });

    const result = await streamGeminiChat({
      messages: workingMessages,
      requestedModel: model ?? conversation.model,
      systemPrompt: systemPrompt ?? conversation.systemPrompt,
      attachments,
      signal: abortController.signal,
      onMeta: (meta) => {
        activeModel = meta.model;
        sendSseEvent(res, 'meta', meta);
      },
      onToken: (token) => {
        streamedText += token;
        sendSseEvent(res, 'token', { token });
      },
    });

    activeModel = result.model;

    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: result.text || streamedText,
      createdAt: new Date().toISOString(),
      model: activeModel,
    };

    const nextMessages = [...workingMessages, assistantMessage];
    let nextTitle = conversation.title;
    const firstUserMsg = nextMessages.find((m) => m.role === 'user');
    if (
      autoTitle &&
      (nextTitle === 'New Chat' || !nextTitle.trim()) &&
      firstUserMsg &&
      !abortController.signal.aborted
    ) {
      nextTitle = await generateConversationTitle(
        firstUserMsg.content,
        activeModel,
      );
    }

    const finalConversation = await store.save({
      ...conversation,
      title: nextTitle,
      model: activeModel,
      messages: nextMessages,
    });

    sendSseEvent(res, 'done', {
      conversation: finalConversation,
      assistantMessage,
    });
    res.end();
  } catch (error) {
    if (abortController.signal.aborted) {
      if (streamedText.trim()) {
        const partialMessage: ChatMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: streamedText,
          createdAt: new Date().toISOString(),
          model: activeModel || undefined,
        };
        await store.save({
          ...conversation,
          messages: [...workingMessages, partialMessage],
        });
      }
      if (!res.writableEnded) {
        res.end();
      }
      return;
    }

    const status =
      error instanceof GeminiServiceError ? error.status : 500;
    const messageText =
      error instanceof Error
        ? error.message
        : 'Failed to generate Gemini response.';

    sendSseEvent(res, 'error', {
      status,
      message: messageText,
    });
    res.end();
  }
}
