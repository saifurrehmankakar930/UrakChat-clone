import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  clearAllConversations as apiClearAllConversations,
  deleteConversation as apiDeleteConversation,
  fetchConversations,
  fetchHealth,
  fetchModels,
  streamChat,
  updateConversation as apiUpdateConversation,
} from '../services/api';
import type {
  AppSettings,
  AttachmentContext,
  ChatMessage,
  Conversation,
  GeminiModelInfo,
  HealthResponse,
} from '../types/chat';

const SETTINGS_STORAGE_KEY = 'urakchat.settings.v2';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  defaultModel: '',
  systemPrompt: '',
  autoGenerateTitles: true,
  autoScroll: true,
  profile: {
    name: 'Workspace User',
    role: 'Gemini Workspace',
  },
};

function loadSavedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      profile: {
        ...DEFAULT_SETTINGS.profile,
        ...(parsed.profile ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (next: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => void;
  toggleTheme: () => void;
  conversations: Conversation[];
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  activeConversation: Conversation | null;
  models: GeminiModelInfo[];
  modelsLoading: boolean;
  geminiConfigured: boolean;
  health: HealthResponse | null;
  selectedModelId: string;
  selectedModelInfo: GeminiModelInfo | null;
  refreshModels: (force?: boolean) => Promise<void>;
  refreshHealth: () => Promise<void>;
  isStreaming: boolean;
  isWaitingForFirstToken: boolean;
  streamingContent: string;
  streamingModel: string;
  chatError: string | null;
  setChatError: (err: string | null) => void;
  sendMessage: (text: string, attachments: AttachmentContext[], targetConvId?: string) => Promise<string | null>;
  editAndRegenerate: (messageId: string, newContent: string) => Promise<void>;
  regenerateResponse: (messageId: string) => Promise<void>;
  stopGenerating: () => void;
  renameConversation: (id: string, title: string) => Promise<void>;
  clearConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  clearAllConversations: () => Promise<void>;
  selectModel: (modelId: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(loadSavedSettings);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [models, setModels] = useState<GeminiModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [health, setHealth] = useState<HealthResponse | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [isWaitingForFirstToken, setIsWaitingForFirstToken] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [streamingModel, setStreamingModel] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  // Sync theme with <html>
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark = window.matchMedia(
        '(prefers-color-scheme: dark)',
      ).matches;
      const isDark =
        settings.theme === 'dark' ||
        (settings.theme === 'system' && prefersDark);
      document.documentElement.classList.toggle('dark', isDark);
    };

    applyTheme();
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Storage unavailable
    }
  }, [settings]);

  const updateSettings = useCallback(
    (next: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => {
      setSettings((prev) =>
        typeof next === 'function' ? next(prev) : { ...prev, ...next },
      );
    },
    [],
  );

  const toggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch {
      // Handled gracefully in UI
    }
  }, []);

  const refreshModels = useCallback(async (force = false) => {
    setModelsLoading(true);
    try {
      const res = await fetchModels(force);
      setModels(res.models);
      setGeminiConfigured(res.configured);

      if (res.models.length === 0 && res.warning) {
        setChatError(res.warning);
      }

      setSettings((prev) => {
        const stillExists = res.models.some((m) => m.id === prev.defaultModel);
        if (stillExists) return prev;
        if (res.defaultModel) {
          return { ...prev, defaultModel: res.defaultModel.id };
        }
        return prev;
      });
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Unable to fetch available Gemini models.',
      );
    } finally {
      setModelsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshModels(false);
    void refreshHealth();
    fetchConversations()
      .then((list) => {
        setConversations(list);
        if (list.length > 0) {
          setActiveId((prev) => prev ?? list[0].id);
        }
      })
      .catch((err) => {
        setChatError(
          err instanceof Error
            ? err.message
            : 'Unable to load conversation history.',
        );
      });
  }, [refreshModels, refreshHealth]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  const selectedModelId = useMemo(() => {
    if (
      activeConversation?.model &&
      models.some((m) => m.id === activeConversation.model)
    ) {
      return activeConversation.model;
    }
    if (
      settings.defaultModel &&
      models.some((m) => m.id === settings.defaultModel)
    ) {
      return settings.defaultModel;
    }
    return models[0]?.id ?? '';
  }, [activeConversation?.model, settings.defaultModel, models]);

  const selectedModelInfo = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? null,
    [models, selectedModelId],
  );

  const upsertConversation = useCallback((conv: Conversation) => {
    setConversations((prev) => {
      const rest = prev.filter((c) => c.id !== conv.id);
      return [conv, ...rest];
    });
  }, []);

  const executeStream = useCallback(
    async (opts: {
      conversationId?: string;
      message?: string;
      editMessageId?: string;
      regenerateFromMessageId?: string;
      attachments?: AttachmentContext[];
    }): Promise<string | null> => {
      if (inFlightRef.current) return null;
      inFlightRef.current = true;

      setChatError(null);
      setIsStreaming(true);
      setIsWaitingForFirstToken(true);
      setStreamingContent('');
      setStreamingModel(selectedModelId);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const targetConvId = opts.conversationId ?? activeId ?? 'pending-chat';
      const nowIso = new Date().toISOString();

      if (
        !opts.editMessageId &&
        !opts.regenerateFromMessageId &&
        opts.message !== undefined
      ) {
        const optimisticUserMsg: ChatMessage = {
          id: `temp-user-${Date.now()}`,
          role: 'user',
          content:
            opts.message.trim() ||
            'Please summarize and analyze the attached document.',
          createdAt: nowIso,
          attachments: opts.attachments?.map((a) => ({
            id: a.id,
            name: a.name,
            size: a.size,
            mimeType: a.mimeType,
            charCount: a.charCount ?? a.text.length,
            truncated: a.truncated,
          })),
        };

        if (activeConversation && activeConversation.id === opts.conversationId) {
          upsertConversation({
            ...activeConversation,
            messages: [...activeConversation.messages, optimisticUserMsg],
            updatedAt: nowIso,
          });
        } else if (!opts.conversationId) {
          const tempConv: Conversation = {
            id: targetConvId,
            title: 'New Chat',
            model: selectedModelId || undefined,
            systemPrompt: settings.systemPrompt,
            messages: [optimisticUserMsg],
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          setActiveId(targetConvId);
          upsertConversation(tempConv);
        }
      }

      let resolvedId: string | null = opts.conversationId ?? null;

      try {
        await streamChat({
          conversationId: opts.conversationId,
          message: opts.message,
          editMessageId: opts.editMessageId,
          regenerateFromMessageId: opts.regenerateFromMessageId,
          model: selectedModelId || undefined,
          systemPrompt:
            activeConversation?.systemPrompt ?? settings.systemPrompt,
          autoTitle: settings.autoGenerateTitles,
          attachments: opts.attachments,
          signal: controller.signal,
          onConversationInit: (data) => {
            resolvedId = data.conversationId;
            setConversations((prev) => {
              const filtered = prev.filter(
                (c) => c.id !== targetConvId && c.id !== data.conversationId,
              );
              const existing = prev.find((c) => c.id === data.conversationId);
              const nextConv: Conversation = {
                id: data.conversationId,
                title: data.title,
                model: selectedModelId || existing?.model,
                systemPrompt: existing?.systemPrompt ?? settings.systemPrompt,
                messages: data.messages,
                createdAt: existing?.createdAt ?? nowIso,
                updatedAt: nowIso,
              };
              return [nextConv, ...filtered];
            });
            setActiveId(data.conversationId);
          },
          onMeta: (meta) => {
            setStreamingModel(meta.model);
          },
          onToken: (token) => {
            setIsWaitingForFirstToken(false);
            setStreamingContent((prev) => prev + token);
          },
          onDone: ({ conversation }) => {
            resolvedId = conversation.id;
            upsertConversation(conversation);
            setActiveId(conversation.id);
          },
        });
      } catch (err) {
        if (controller.signal.aborted) {
          if (resolvedId && resolvedId !== 'pending-chat') {
            const refreshed = await fetchConversations().catch(() => null);
            if (refreshed) {
              setConversations(refreshed);
            }
          }
        } else {
          setChatError(
            err instanceof Error
              ? err.message
              : 'Failed to generate Gemini response.',
          );
          const refreshed = await fetchConversations().catch(() => null);
          if (refreshed) {
            setConversations(refreshed);
            if (resolvedId && refreshed.some((c) => c.id === resolvedId)) {
              setActiveId(resolvedId);
            } else if (targetConvId === 'pending-chat') {
              setActiveId(refreshed[0]?.id ?? null);
            }
          }
        }
      } finally {
        abortControllerRef.current = null;
        inFlightRef.current = false;
        setIsStreaming(false);
        setIsWaitingForFirstToken(false);
        setStreamingContent('');
      }

      return resolvedId;
    },
    [
      selectedModelId,
      activeId,
      activeConversation,
      settings.systemPrompt,
      settings.autoGenerateTitles,
      upsertConversation,
    ],
  );

  const sendMessage = useCallback(
    async (
      text: string,
      attachments: AttachmentContext[],
      targetConvId?: string,
    ) => {
      return executeStream({
        conversationId: targetConvId ?? activeConversation?.id,
        message: text,
        attachments,
      });
    },
    [executeStream, activeConversation?.id],
  );

  const editAndRegenerate = useCallback(
    async (messageId: string, newContent: string) => {
      if (!activeConversation) return;
      await executeStream({
        conversationId: activeConversation.id,
        editMessageId: messageId,
        message: newContent,
      });
    },
    [executeStream, activeConversation],
  );

  const regenerateResponse = useCallback(
    async (messageId: string) => {
      if (!activeConversation) return;
      await executeStream({
        conversationId: activeConversation.id,
        regenerateFromMessageId: messageId,
      });
    },
    [executeStream, activeConversation],
  );

  const stopGenerating = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const renameConversation = useCallback(
    async (id: string, title: string) => {
      try {
        const updated = await apiUpdateConversation(id, { title });
        upsertConversation(updated);
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : 'Failed to rename conversation.',
        );
      }
    },
    [upsertConversation],
  );

  const clearConversation = useCallback(
    async (id: string) => {
      try {
        const updated = await apiUpdateConversation(id, { clear: true });
        upsertConversation(updated);
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : 'Failed to clear conversation.',
        );
      }
    },
    [upsertConversation],
  );

  const deleteConversation = useCallback(
    async (id: string) => {
      try {
        await apiDeleteConversation(id);
        setConversations((prev) => {
          const next = prev.filter((c) => c.id !== id);
          if (activeId === id) {
            setActiveId(next[0]?.id ?? null);
          }
          return next;
        });
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : 'Failed to delete conversation.',
        );
      }
    },
    [activeId],
  );

  const clearAllConversations = useCallback(async () => {
    try {
      await apiClearAllConversations();
      setConversations([]);
      setActiveId(null);
    } catch (err) {
      setChatError(
        err instanceof Error
          ? err.message
          : 'Failed to clear all conversations.',
      );
    }
  }, []);

  const selectModel = useCallback(
    async (modelId: string) => {
      updateSettings({ defaultModel: modelId });
      if (activeConversation) {
        try {
          const updated = await apiUpdateConversation(activeConversation.id, {
            model: modelId,
          });
          upsertConversation(updated);
        } catch {
          // Local default still updated
        }
      }
    },
    [updateSettings, activeConversation, upsertConversation],
  );

  const value: AppContextValue = {
    settings,
    updateSettings,
    toggleTheme,
    conversations,
    activeId,
    setActiveId,
    activeConversation,
    models,
    modelsLoading,
    geminiConfigured,
    health,
    selectedModelId,
    selectedModelInfo,
    refreshModels,
    refreshHealth,
    isStreaming,
    isWaitingForFirstToken,
    streamingContent,
    streamingModel,
    chatError,
    setChatError,
    sendMessage,
    editAndRegenerate,
    regenerateResponse,
    stopGenerating,
    renameConversation,
    clearConversation,
    deleteConversation,
    clearAllConversations,
    selectModel,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside AppProvider');
  }
  return ctx;
}
