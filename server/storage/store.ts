import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { MongoClient, type Collection } from 'mongodb';
import { getEnvConfig } from '../config/env.ts';
import type { Conversation } from '../types.ts';
import { logger } from '../utils/logger.ts';

export interface ConversationStore {
  init(): Promise<void>;
  list(): Promise<Conversation[]>;
  get(id: string): Promise<Conversation | null>;
  create(input?: {
    title?: string;
    model?: string;
    systemPrompt?: string;
  }): Promise<Conversation>;
  save(conversation: Conversation): Promise<Conversation>;
  delete(id: string): Promise<boolean>;
  clearAll(): Promise<number>;
  getStorageType(): 'mongodb' | 'file';
}

class FileConversationStore implements ConversationStore {
  private readonly dataDir: string;
  private readonly filePath: string;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.dataDir = path.resolve(process.cwd(), 'data');
    this.filePath = path.resolve(this.dataDir, 'conversations.json');
    if (!this.filePath.startsWith(this.dataDir + path.sep)) {
      throw new Error('Invalid storage file path');
    }
  }

  async init(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      await fs.access(this.filePath);
    } catch {
      await this.atomicWrite([]);
    }
  }

  private async readAll(): Promise<Conversation[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as Conversation[]) : [];
    } catch {
      return [];
    }
  }

  private async atomicWrite(conversations: Conversation[]): Promise<void> {
    const tmpPath = path.resolve(
      this.dataDir,
      `conversations.${crypto.randomUUID()}.tmp`,
    );
    await fs.writeFile(tmpPath, JSON.stringify(conversations, null, 2), 'utf8');
    await fs.rename(tmpPath, this.filePath);
  }

  private enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const result = this.writeQueue.then(task);
    this.writeQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async list(): Promise<Conversation[]> {
    const all = await this.readAll();
    return [...all].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
  }

  async get(id: string): Promise<Conversation | null> {
    const all = await this.readAll();
    return all.find((c) => c.id === id) ?? null;
  }

  async create(input?: {
    title?: string;
    model?: string;
    systemPrompt?: string;
  }): Promise<Conversation> {
    return this.enqueueWrite(async () => {
      const now = new Date().toISOString();
      const conversation: Conversation = {
        id: crypto.randomUUID(),
        title: input?.title?.trim() || 'New Chat',
        model: input?.model,
        systemPrompt: input?.systemPrompt,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      const all = await this.readAll();
      all.unshift(conversation);
      await this.atomicWrite(all);
      return conversation;
    });
  }

  async save(conversation: Conversation): Promise<Conversation> {
    return this.enqueueWrite(async () => {
      const all = await this.readAll();
      const idx = all.findIndex((c) => c.id === conversation.id);
      const updated: Conversation = {
        ...conversation,
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) {
        all[idx] = updated;
      } else {
        all.unshift(updated);
      }
      await this.atomicWrite(all);
      return updated;
    });
  }

  async delete(id: string): Promise<boolean> {
    return this.enqueueWrite(async () => {
      const all = await this.readAll();
      const filtered = all.filter((c) => c.id !== id);
      if (filtered.length === all.length) {
        return false;
      }
      await this.atomicWrite(filtered);
      return true;
    });
  }

  async clearAll(): Promise<number> {
    return this.enqueueWrite(async () => {
      const all = await this.readAll();
      const count = all.length;
      await this.atomicWrite([]);
      return count;
    });
  }

  getStorageType(): 'mongodb' | 'file' {
    return 'file';
  }
}

class MongoConversationStore implements ConversationStore {
  private client: MongoClient;
  private collection: Collection<Conversation> | null = null;

  constructor(uri: string) {
    this.client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
    });
  }

  async init(): Promise<void> {
    await this.client.connect();
    const db = this.client.db();
    this.collection = db.collection<Conversation>('conversations');
    await this.collection.createIndex({ id: 1 }, { unique: true });
    await this.collection.createIndex({ updatedAt: -1 });
  }

  private getCollection(): Collection<Conversation> {
    if (!this.collection) {
      throw new Error('MongoDB store not initialized');
    }
    return this.collection;
  }

  async list(): Promise<Conversation[]> {
    return this.getCollection()
      .find({}, { projection: { _id: 0 } })
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async get(id: string): Promise<Conversation | null> {
    const doc = await this.getCollection().findOne(
      { id: String(id) },
      { projection: { _id: 0 } },
    );
    return doc ?? null;
  }

  async create(input?: {
    title?: string;
    model?: string;
    systemPrompt?: string;
  }): Promise<Conversation> {
    const now = new Date().toISOString();
    const conversation: Conversation = {
      id: crypto.randomUUID(),
      title: input?.title?.trim() || 'New Chat',
      model: input?.model,
      systemPrompt: input?.systemPrompt,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    await this.getCollection().insertOne({ ...conversation });
    return conversation;
  }

  async save(conversation: Conversation): Promise<Conversation> {
    const updated: Conversation = {
      ...conversation,
      updatedAt: new Date().toISOString(),
    };
    await this.getCollection().updateOne(
      { id: String(updated.id) },
      { $set: updated },
      { upsert: true },
    );
    return updated;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.getCollection().deleteOne({ id: String(id) });
    return result.deletedCount > 0;
  }

  async clearAll(): Promise<number> {
    const result = await this.getCollection().deleteMany({});
    return result.deletedCount;
  }

  getStorageType(): 'mongodb' | 'file' {
    return 'mongodb';
  }
}

let storeInstance: ConversationStore | null = null;

export async function getStore(): Promise<ConversationStore> {
  if (storeInstance) {
    return storeInstance;
  }

  const { mongodbUri } = getEnvConfig();
  if (mongodbUri) {
    try {
      const mongoStore = new MongoConversationStore(mongodbUri);
      await mongoStore.init();
      storeInstance = mongoStore;
      logger.info('Connected to MongoDB conversation storage');
      return storeInstance;
    } catch (error) {
      logger.warn(
        `MongoDB unavailable, falling back to local JSON file storage (${error instanceof Error ? error.message : 'connection error'})`,
      );
    }
  }

  const fileStore = new FileConversationStore();
  await fileStore.init();
  storeInstance = fileStore;
  logger.info('Using local JSON file conversation storage');
  return storeInstance;
}
