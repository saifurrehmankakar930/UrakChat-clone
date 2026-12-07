import { GoogleGenAI, type Content } from '@google/genai';
import { getEnvConfig } from '../config/env.ts';
import type {
  AttachmentContext,
  ChatMessage,
  GeminiModelInfo,
} from '../types.ts';

export class GeminiServiceError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'GeminiServiceError';
    this.status = status;
  }
}

const EXCLUDED_MODEL_PATTERNS = [
  /gemini-1\.0/i,
  /gemini-1\.5/i,
  /gemini-2\.0/i,
  /^gemini-pro$/i,
  /embedding/i,
  /imagen/i,
  /veo/i,
  /lyria/i,
  /tts/i,
  /transcribe/i,
  /-live/i,
  /-image/i,
  /nano-banana/i,
  /decision/i,
  /genie/i,
  /robotics/i,
  /computer-use/i,
  /customtools/i,
  /aqa/i,
];

let cachedModels: { models: GeminiModelInfo[]; fetchedAt: number } | null = null;
const MODEL_CACHE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 60_000;

export function isGeminiConfigured(): boolean {
  return Boolean(getEnvConfig().geminiApiKey);
}

function getGeminiClient(): GoogleGenAI {
  const { geminiApiKey } = getEnvConfig();
  if (!geminiApiKey) {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or .env.',
      503,
    );
  }
  return new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function mapGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }

  const rawMsg =
    err instanceof Error ? err.message : 'Gemini request failed unexpectedly.';
  const statusFromErr =
    err && typeof err === 'object' && 'status' in err && typeof err.status === 'number'
      ? err.status
      : undefined;

  if (/PERMISSION_DENIED|reported as leaked|403/i.test(rawMsg) || statusFromErr === 403) {
    return new GeminiServiceError(
      'Gemini API key was denied (invalid permissions or reported as leaked). Please check or replace GEMINI_API_KEY in Settings > Secrets.',
      403,
    );
  }

  if (/API_KEY_INVALID|invalid api key|401/i.test(rawMsg) || statusFromErr === 401) {
    return new GeminiServiceError(
      'Gemini API key is invalid. Please verify GEMINI_API_KEY in Settings > Secrets or .env.',
      401,
    );
  }

  if (/RESOURCE_EXHAUSTED|quota|rate.?limit|429/i.test(rawMsg) || statusFromErr === 429) {
    return new GeminiServiceError(
      'Gemini API quota or rate limit exceeded. Wait briefly, switch models, or verify billing in Settings > Secrets.',
      429,
    );
  }

  if (/NOT_FOUND|not found|is not supported|404/i.test(rawMsg) || statusFromErr === 404) {
    return new GeminiServiceError(
      'The selected Gemini model is unavailable for this API key. Refresh the model list and choose another model.',
      404,
    );
  }

  if (/timeout|timed out|AbortError/i.test(rawMsg)) {
    return new GeminiServiceError(
      'Gemini request timed out. Please try again with a shorter prompt or check connectivity.',
      504,
    );
  }

  return new GeminiServiceError(
    rawMsg.replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED]'),
    statusFromErr || 502,
  );
}

function buildCapabilities(
  supportedActions: string[],
  inputTokenLimit?: number,
): {
  capabilities: string[];
  supportsStreaming: boolean;
  supportsDocumentContext: boolean;
} {
  const capabilities: string[] = [];
  const hasGenerate =
    supportedActions.length === 0 ||
    supportedActions.includes('generateContent');
  const supportsStreaming =
    supportedActions.length === 0 ||
    supportedActions.includes('streamGenerateContent') ||
    supportedActions.includes('generateContent');
  const supportsDocumentContext =
    hasGenerate && (inputTokenLimit === undefined || inputTokenLimit >= 8192);

  if (hasGenerate) capabilities.push('Text generation');
  if (supportsStreaming) capabilities.push('Streaming');
  if (supportsDocumentContext) capabilities.push('Document context');

  return {
    capabilities,
    supportsStreaming,
    supportsDocumentContext,
  };
}

export async function listAvailableModels(forceRefresh = false): Promise<{
  models: GeminiModelInfo[];
  defaultModel: GeminiModelInfo | null;
  configured: boolean;
  warning?: string;
}> {
  if (!isGeminiConfigured()) {
    return {
      models: [],
      defaultModel: null,
      configured: false,
      warning:
        'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets or .env.',
    };
  }

  if (
    !forceRefresh &&
    cachedModels &&
    Date.now() - cachedModels.fetchedAt < MODEL_CACHE_TTL_MS
  ) {
    return {
      models: cachedModels.models,
      defaultModel: pickDefaultModel(cachedModels.models),
      configured: true,
    };
  }

  try {
    const ai = getGeminiClient();
    const pager = await ai.models.list();
    const models: GeminiModelInfo[] = [];

    for await (const model of pager) {
      const rawName = model.name || '';
      const cleanId = rawName.replace(/^models\//, '');
      if (!cleanId) continue;

      const supportedActions = model.supportedActions || [];
      if (
        supportedActions.length > 0 &&
        !supportedActions.includes('generateContent')
      ) {
        continue;
      }

      if (EXCLUDED_MODEL_PATTERNS.some((re) => re.test(cleanId))) {
        continue;
      }

      const { capabilities, supportsStreaming, supportsDocumentContext } =
        buildCapabilities(supportedActions, model.inputTokenLimit);

      models.push({
        id: cleanId,
        name: cleanId,
        displayName: model.displayName || cleanId,
        description: model.description,
        inputTokenLimit: model.inputTokenLimit,
        outputTokenLimit: model.outputTokenLimit,
        supportedActions,
        capabilities,
        supportsStreaming,
        supportsDocumentContext,
      });
    }

    models.sort((a, b) => a.displayName.localeCompare(b.displayName));

    if (models.length > 0) {
      cachedModels = { models, fetchedAt: Date.now() };
    }

    return {
      models,
      defaultModel: pickDefaultModel(models),
      configured: true,
    };
  } catch (err) {
    const mapped = mapGeminiError(err);
    return {
      models: [],
      defaultModel: null,
      configured: true,
      warning: mapped.message,
    };
  }
}

function pickDefaultModel(models: GeminiModelInfo[]): GeminiModelInfo | null {
  if (models.length === 0) return null;
  return (
    models.find((m) => m.id === 'gemini-4-hydrogen') ||
    models.find((m) => /flash|hydrogen/i.test(m.id)) ||
    models[0]
  );
}

function buildGeminiContents(
  messages: ChatMessage[],
  activeAttachments?: AttachmentContext[],
): Content[] {
  const contents: Content[] = [];
  const lastUserIndex = messages.reduce(
    (acc, m, idx) => (m.role === 'user' ? idx : acc),
    -1,
  );

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (msg.role === 'system') continue;

    const role: 'user' | 'model' = msg.role === 'assistant' ? 'model' : 'user';
    let text = msg.content;

    if (
      i === lastUserIndex &&
      activeAttachments &&
      activeAttachments.length > 0
    ) {
      const docsBlock = activeAttachments
        .map(
          (att) =>
            `[Attached Document: ${att.name}${att.truncated ? ' (excerpt)' : ''}]\n${att.text}\n[End of ${att.name}]`,
        )
        .join('\n\n');
      text = `${docsBlock}\n\nUser Question:\n${text}`;
    } else if (msg.attachments && msg.attachments.length > 0 && i !== lastUserIndex) {
      const note = msg.attachments.map((a) => a.name).join(', ');
      text = `[Previously attached document(s): ${note}]\n${text}`;
    }

    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts = [...(last.parts ?? []), { text }];
    } else {
      contents.push({
        role,
        parts: [{ text }],
      });
    }
  }

  return contents;
}

export async function streamGeminiChat(params: {
  messages: ChatMessage[];
  requestedModel?: string;
  systemPrompt?: string;
  attachments?: AttachmentContext[];
  signal: AbortSignal;
  onMeta: (meta: { model: string; streaming: boolean }) => void;
  onToken: (token: string) => void;
}): Promise<{ text: string; model: string }> {
  const ai = getGeminiClient();
  const { models, defaultModel, warning } = await listAvailableModels();

  let modelInfo = params.requestedModel
    ? models.find((m) => m.id === params.requestedModel)
    : undefined;

  if (params.requestedModel && models.length > 0 && !modelInfo) {
    throw new GeminiServiceError(
      `Model "${params.requestedModel}" is not available for your current Gemini API key. Please select an available model.`,
      404,
    );
  }

  if (!modelInfo) {
    if (defaultModel) {
      modelInfo = defaultModel;
    } else if (warning) {
      throw new GeminiServiceError(warning, 403);
    } else {
      throw new GeminiServiceError(
        'No compatible Gemini text models were returned for your API key.',
        404,
      );
    }
  }

  const contents = buildGeminiContents(params.messages, params.attachments);
  if (contents.length === 0) {
    throw new GeminiServiceError('No user message provided.', 400);
  }

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(
    () => timeoutController.abort(),
    REQUEST_TIMEOUT_MS,
  );
  const combinedSignal = AbortSignal.any([
    params.signal,
    timeoutController.signal,
  ]);

  const config = {
    ...(params.systemPrompt?.trim()
      ? { systemInstruction: params.systemPrompt.trim() }
      : {}),
    abortSignal: combinedSignal,
  };

  try {
    if (modelInfo.supportsStreaming) {
      params.onMeta({ model: modelInfo.id, streaming: true });
      try {
        const stream = await ai.models.generateContentStream({
          model: modelInfo.id,
          contents,
          config,
        });

        let fullText = '';
        for await (const chunk of stream) {
          if (combinedSignal.aborted) {
            break;
          }
          const token = chunk.text;
          if (token) {
            fullText += token;
            params.onToken(token);
          }
        }
        clearTimeout(timeoutId);
        return { text: fullText, model: modelInfo.id };
      } catch (streamErr) {
        if (params.signal.aborted) {
          throw streamErr;
        }
        const msg = streamErr instanceof Error ? streamErr.message : '';
        if (/stream.*not supported|unsupported/i.test(msg)) {
          // Graceful fallback to non-streaming generateContent
          params.onMeta({ model: modelInfo.id, streaming: false });
          const resp = await ai.models.generateContent({
            model: modelInfo.id,
            contents,
            config,
          });
          const text = resp.text || '';
          if (text) {
            params.onToken(text);
          }
          clearTimeout(timeoutId);
          return { text, model: modelInfo.id };
        }
        throw streamErr;
      }
    } else {
      params.onMeta({ model: modelInfo.id, streaming: false });
      const resp = await ai.models.generateContent({
        model: modelInfo.id,
        contents,
        config,
      });
      const text = resp.text || '';
      if (text) {
        params.onToken(text);
      }
      clearTimeout(timeoutId);
      return { text, model: modelInfo.id };
    }
  } catch (err) {
    clearTimeout(timeoutId);
    if (params.signal.aborted) {
      throw err;
    }
    if (timeoutController.signal.aborted) {
      throw new GeminiServiceError(
        'Gemini request timed out after 60 seconds.',
        504,
      );
    }
    throw mapGeminiError(err);
  }
}

export async function generateConversationTitle(
  firstUserMessage: string,
  modelId: string,
): Promise<string> {
  const cleanPrompt = firstUserMessage.trim().slice(0, 600);
  const fallbackTitle =
    cleanPrompt.length > 48
      ? `${cleanPrompt.slice(0, 45).trim()}...`
      : cleanPrompt || 'New Chat';

  try {
    const ai = getGeminiClient();
    const resp = await ai.models.generateContent({
      model: modelId,
      contents: cleanPrompt,
      config: {
        systemInstruction:
          'Summarize this user prompt into a concise 3 to 6 word chat title. Return only the title text without quotes, markdown, or trailing punctuation.',
      },
    });
    const raw = resp.text?.trim();
    if (raw) {
      return raw.replace(/^["']|["']$/g, '').slice(0, 80);
    }
  } catch {
    // Non-critical; fallback title keeps chat functional
  }

  return fallbackTitle;
}
