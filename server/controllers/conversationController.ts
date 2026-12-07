import type { Request, Response } from 'express';
import { z } from 'zod';
import { getStore } from '../storage/store.ts';
import type { Conversation } from '../types.ts';

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  systemPrompt: z.string().max(4000).optional(),
});

const patchConversationSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  model: z.string().trim().min(1).max(120).optional(),
  systemPrompt: z.string().max(4000).optional(),
  clear: z.boolean().optional(),
  editMessage: z
    .object({
      messageId: z.string().min(1).max(120),
      content: z.string().trim().min(1).max(32_000),
    })
    .optional(),
  truncateAfterMessageId: z.string().min(1).max(120).optional(),
});

export async function listConversations(_req: Request, res: Response) {
  const store = await getStore();
  const conversations = await store.list();
  res.json({ conversations });
}

export async function createConversation(req: Request, res: Response) {
  const parsed = createConversationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid conversation payload.',
    });
    return;
  }

  const store = await getStore();
  const conversation = await store.create(parsed.data);
  res.status(201).json({ conversation });
}

export async function getConversation(req: Request, res: Response) {
  const id = String(req.params.id);
  const store = await getStore();
  const conversation = await store.get(id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ conversation });
}

export async function updateConversation(req: Request, res: Response) {
  const id = String(req.params.id);
  const parsed = patchConversationSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid update payload.',
    });
    return;
  }

  const store = await getStore();
  const conversation = await store.get(id);
  if (!conversation) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }

  const data = parsed.data;
  const updated: Conversation = {
    ...conversation,
    messages: [...conversation.messages],
  };

  if (data.title !== undefined) updated.title = data.title;
  if (data.model !== undefined) updated.model = data.model;
  if (data.systemPrompt !== undefined) updated.systemPrompt = data.systemPrompt;

  if (data.clear) {
    updated.messages = [];
  } else if (data.editMessage) {
    const idx = updated.messages.findIndex(
      (m) => m.id === data.editMessage?.messageId,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Target message not found.' });
      return;
    }
    updated.messages[idx] = {
      ...updated.messages[idx],
      content: data.editMessage.content,
    };
    updated.messages = updated.messages.slice(0, idx + 1);
  } else if (data.truncateAfterMessageId) {
    const idx = updated.messages.findIndex(
      (m) => m.id === data.truncateAfterMessageId,
    );
    if (idx === -1) {
      res.status(404).json({ error: 'Target message not found.' });
      return;
    }
    updated.messages = updated.messages.slice(0, idx + 1);
  }

  const saved = await store.save(updated);
  res.json({ conversation: saved });
}

export async function deleteConversation(req: Request, res: Response) {
  const id = String(req.params.id);
  const store = await getStore();
  const deleted = await store.delete(id);
  if (!deleted) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  res.json({ deleted: true, id });
}

export async function clearAllConversations(_req: Request, res: Response) {
  const store = await getStore();
  const deletedCount = await store.clearAll();
  res.json({ cleared: true, deletedCount });
}
