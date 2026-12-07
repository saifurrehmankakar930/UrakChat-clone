import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UrakLogo } from '../components/UrakLogo';
import { useAppContext } from '../context/AppContext';
import type { ThemePreference } from '../types/chat';
import { exportAllUserData } from '../utils/export';

const SYSTEM_PROMPT_PRESETS = [
  {
    label: 'Balanced Assistant',
    prompt:
      'You are UrakChat, a thoughtful, accurate, and clear AI assistant. Give well-structured answers with practical examples when helpful.',
  },
  {
    label: 'Senior Engineer',
    prompt:
      'You are a pragmatic senior software architect. Prioritize clean, secure, production-ready code, explicit edge-case handling, and concise technical explanations.',
  },
  {
    label: 'Concise Editor',
    prompt:
      'Be direct, crisp, and analytical. Lead with the answer, avoid filler, and structure key points cleanly.',
  },
];

export function Settings() {
  const {
    settings,
    updateSettings,
    conversations,
    models,
    modelsLoading,
    health,
    refreshModels,
    refreshHealth,
    clearAllConversations,
  } = useAppContext();

  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const selectedModel = models.find((m) => m.id === settings.defaultModel);

  const flashSaved = () => {
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1600);
  };

  return (
    <div className="min-h-dvh bg-[#F8FAFC] dark:bg-[#0B0F0E] text-[#17211D] dark:text-[#F8FAFC]">
      <header className="sticky top-0 z-20 h-14 border-b border-black/8 dark:border-white/8 bg-[#F8FAFC]/90 dark:bg-[#0B0F0E]/90 backdrop-blur-xs">
        <div className="max-w-4xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/10 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Chat</span>
            </Link>
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight">
              UrakChat Settings
            </h1>
          </div>

          {savedBanner && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] dark:text-[#10B981]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Preferences saved</span>
            </span>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Theme & Appearance */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold">Appearance</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              Choose between dark obsidian, crisp light, or system preference.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 max-w-md">
            {(
              [
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'system', label: 'System', icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = settings.theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    updateSettings({ theme: id as ThemePreference });
                    flashSaved();
                  }}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#059669]/10 dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                      : 'border-black/10 dark:border-white/10 text-[#64748B] dark:text-[#94A3B8] hover:bg-black/4 dark:hover:bg-white/4'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Default Gemini Model */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold">
                Default Gemini Model
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Dynamically loaded from the Google Gemini API model-list endpoint.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                void refreshModels(true);
                void refreshHealth();
              }}
              disabled={modelsLoading}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] dark:text-[#10B981] hover:underline disabled:opacity-50 cursor-pointer shrink-0"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${modelsLoading ? 'animate-spin' : ''}`}
              />
              <span>Refresh models</span>
            </button>
          </div>

          <select
            value={settings.defaultModel}
            onChange={(e) => {
              updateSettings({ defaultModel: e.target.value });
              flashSaved();
            }}
            disabled={models.length === 0}
            aria-label="Default Gemini model"
            className="w-full rounded-xl border border-black/12 dark:border-white/12 bg-[#F8FAFC] dark:bg-[#0B0F0E] px-3.5 py-2.5 text-sm text-[#17211D] dark:text-[#F8FAFC] focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
          >
            {models.length === 0 ? (
              <option value="">
                {modelsLoading
                  ? 'Loading available Gemini models...'
                  : 'No Gemini models available'}
              </option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} ({m.id})
                </option>
              ))
            )}
          </select>

          {selectedModel && (
            <div className="rounded-xl border border-black/8 dark:border-white/8 bg-[#F1F5F3] dark:bg-[#111816] px-4 py-3 text-xs space-y-1">
              <div className="font-medium text-[#17211D] dark:text-[#F8FAFC]">
                Capabilities: {selectedModel.capabilities.join(' · ')}
              </div>
              {selectedModel.description && (
                <p className="text-[#64748B] dark:text-[#94A3B8]">
                  {selectedModel.description}
                </p>
              )}
              <div className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {selectedModel.inputTokenLimit
                  ? `Input limit: ${selectedModel.inputTokenLimit.toLocaleString()} tokens`
                  : ''}
                {selectedModel.outputTokenLimit
                  ? ` · Output limit: ${selectedModel.outputTokenLimit.toLocaleString()} tokens`
                  : ''}
              </div>
            </div>
          )}
        </section>

        {/* System Instructions */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold">
                Custom System Prompt
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Applied as system instructions for your Gemini conversations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                updateSettings({ systemPrompt: '' });
                flashSaved();
              }}
              className="text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] cursor-pointer"
            >
              Clear
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {SYSTEM_PROMPT_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  updateSettings({ systemPrompt: preset.prompt });
                  flashSaved();
                }}
                className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/10 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/4 dark:hover:bg-white/6 transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            rows={4}
            value={settings.systemPrompt}
            onChange={(e) => {
              updateSettings({ systemPrompt: e.target.value });
              flashSaved();
            }}
            placeholder="Optional instructions guiding tone, formatting, or domain expertise..."
            className="w-full rounded-xl border border-black/12 dark:border-white/12 bg-[#F8FAFC] dark:bg-[#0B0F0E] px-3.5 py-2.5 text-sm text-[#17211D] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981] resize-y"
          />
        </section>

        {/* Chat Preferences & Profile */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold">
              Chat Preferences &amp; Profile
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              Personalize your local workspace profile and chat behavior.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="settings-profile-name"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                Display Name
              </label>
              <input
                id="settings-profile-name"
                type="text"
                maxLength={40}
                value={settings.profile.name}
                onChange={(e) => {
                  updateSettings((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, name: e.target.value },
                  }));
                  flashSaved();
                }}
                className="w-full rounded-xl border border-black/12 dark:border-white/12 bg-[#F8FAFC] dark:bg-[#0B0F0E] px-3.5 py-2 text-sm focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-profile-role"
                className="block text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mb-1.5"
              >
                Workspace Label
              </label>
              <input
                id="settings-profile-role"
                type="text"
                maxLength={40}
                value={settings.profile.role}
                onChange={(e) => {
                  updateSettings((prev) => ({
                    ...prev,
                    profile: { ...prev.profile, role: e.target.value },
                  }));
                  flashSaved();
                }}
                className="w-full rounded-xl border border-black/12 dark:border-white/12 bg-[#F8FAFC] dark:bg-[#0B0F0E] px-3.5 py-2 text-sm focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-black/8 dark:border-white/8">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium">
                  Auto-generate conversation titles
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Automatically name new chats using Gemini after the first exchange.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoGenerateTitles}
                onChange={(e) => {
                  updateSettings({ autoGenerateTitles: e.target.checked });
                  flashSaved();
                }}
                className="w-4 h-4 accent-[#059669] dark:accent-[#10B981] cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium">
                  Auto-scroll during streaming
                </div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Follow incoming response tokens automatically while at the bottom.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoScroll}
                onChange={(e) => {
                  updateSettings({ autoScroll: e.target.checked });
                  flashSaved();
                }}
                className="w-4 h-4 accent-[#059669] dark:accent-[#10B981] cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* API Connection Status */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold">
                API &amp; Storage Status
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Live server connectivity for Google Gemini and conversation persistence.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void refreshHealth()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] dark:text-[#10B981] hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check status</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-black/8 dark:border-white/8 bg-[#F1F5F3] dark:bg-[#111816] p-3.5 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                {health?.gemini.connected ? (
                  <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#10B981]" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-[#B8860B] dark:text-[#D4AF37]" />
                )}
                <span>Google Gemini API</span>
              </div>
              <div className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {health
                  ? health.gemini.connected
                    ? `Connected · ${health.gemini.availableModels} models ready`
                    : health.gemini.warning || 'Not connected'
                  : 'Checking connection...'}
              </div>
            </div>

            <div className="rounded-xl border border-black/8 dark:border-white/8 bg-[#F1F5F3] dark:bg-[#111816] p-3.5 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                <Database className="w-4 h-4 text-[#059669] dark:text-[#10B981]" />
                <span>Conversation Storage</span>
              </div>
              <div className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                {health
                  ? `${health.storage === 'mongodb' ? 'MongoDB Atlas' : 'Local JSON file'} · ${conversations.length} saved chats`
                  : 'Checking storage...'}
              </div>
            </div>
          </div>
        </section>

        {/* Data Management */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold">
              Data Management
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              Export all saved conversations and preferences, or clear all chat history.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => exportAllUserData(conversations, settings)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-black/12 dark:border-white/12 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#059669] dark:text-[#10B981]" />
              <span>Export All User Data (.json)</span>
            </button>

            <button
              type="button"
              disabled={conversations.length === 0}
              onClick={() => setConfirmClearAllOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-red-500/30 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear All Conversations</span>
            </button>
          </div>
        </section>

        {/* Application Information */}
        <section className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#151D19] p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <UrakLogo size={36} />
            <div>
              <div className="font-display text-sm font-bold">UrakChat</div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Gemini-powered AI chat workspace · SSE streaming · PDF/TXT document context
              </div>
            </div>
          </div>
          <span className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">
            @google/genai
          </span>
        </section>
      </main>

      <ConfirmDialog
        open={confirmClearAllOpen}
        title="Clear all conversations?"
        description="This permanently deletes every saved conversation from storage. Consider exporting your data first."
        confirmLabel="Clear all conversations"
        destructive
        onConfirm={() => {
          setConfirmClearAllOpen(false);
          void clearAllConversations();
        }}
        onCancel={() => setConfirmClearAllOpen(false)}
      />
    </div>
  );
}
