import type { Request, Response } from 'express';
import {
  isGeminiConfigured,
  listAvailableModels,
} from '../services/geminiService.ts';
import { getStore } from '../storage/store.ts';

export async function getHealth(_req: Request, res: Response) {
  const store = await getStore();
  const configured = isGeminiConfigured();
  const modelStatus = configured
    ? await listAvailableModels(false)
    : { models: [], warning: 'GEMINI_API_KEY is not configured.' };

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    storage: store.getStorageType(),
    gemini: {
      configured,
      availableModels: modelStatus.models.length,
      connected: configured && modelStatus.models.length > 0,
      warning: modelStatus.warning,
    },
  });
}

export async function getModels(req: Request, res: Response) {
  const refresh = req.query.refresh === 'true';
  const result = await listAvailableModels(refresh);
  res.json(result);
}
