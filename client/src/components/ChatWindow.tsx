import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  Download,
  Eraser,
  FileCode2,
  FileJson,
  Menu,
  PanelLeftOpen,
  Settings,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { AttachmentContext } from '../types/chat';
import {
  exportConversationAsJson,
  exportConversationAsMarkdown,
} from '../utils/export';
import { ChatInput } from './ChatInput';
import { ConfirmDialog } from './ConfirmDialog';
import { MessageBubble } from './MessageBubble';
import { ModelSelector } from './ModelSelector';
import { PromptCards } from './PromptCards';

interface ChatWindowProps {
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onOpenMobileSidebar: () => void;
  onConversationActivated?: (id: string) => void;
}

export function ChatWindow({
  sidebarCollapsed,
  onExpandSidebar,
  onOpenMobileSidebar,
  onConversationActivated,
}: ChatWindowProps) {
  const {
    settings,
    activeConversation,
    models,
    modelsLoading,
    selectedModelId,
    selectedModelInfo,
    refreshModels,
    selectModel,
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
    clearConversation,
  } = useAppContext();

  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const autoScrollRef = useRef(true);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < 80;
    autoScrollRef.current = atBottom;
    setShowScrollBottom(
      !atBottom && (activeConversation?.messages.length ?? 0) > 0,
    );
  };

  useEffect(() => {
    if (settings.autoScroll && autoScrollRef.current) {
      scrollToBottom('auto');
    }
  }, [
    settings.autoScroll,
    activeConversation?.messages.length,
    streamingContent,
    scrollToBottom,
  ]);

  const handleSend = async (text: string, attachments: AttachmentContext[]) => {
    autoScrollRef.current = true;
    const convId = await sendMessage(text, attachments);
    if (convId && onConversationActivated) {
      onConversationActivated(convId);
    }
  };

  const displayedMessages = activeConversation?.messages ?? [];
  const hasMessages = displayedMessages.length > 0 || isStreaming;

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full relative">
      {/* Top Header */}
      <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-4 border-b border-black/8 dark:border-white/8 bg-[#F8FAFC]/90 dark:bg-[#0B0F0E]/90 backdrop-blur-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="md:hidden p-2 -ml-1 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
            aria-label="Open sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>

          {sidebarCollapsed && (
            <button
              type="button"
              onClick={onExpandSidebar}
              className="hidden md:inline-flex p-2 -ml-1 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          <h1 className="font-display font-semibold text-sm sm:text-[15px] text-[#17211D] dark:text-[#F8FAFC] truncate">
            {activeConversation?.title || 'UrakChat'}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ModelSelector
            models={models}
            selectedModelId={selectedModelId}
            loading={modelsLoading}
            disabled={isStreaming}
            onSelect={(id) => void selectModel(id)}
            onRefresh={() => void refreshModels(true)}
          />

          {activeConversation && activeConversation.messages.length > 0 && (
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => setExportMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/10 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer whitespace-nowrap"
                aria-label="Export conversation"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Export</span>
              </button>

              {exportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#151D19] shadow-lg py-1 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      exportConversationAsMarkdown(activeConversation);
                      setExportMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-left text-[#17211D] dark:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" />
                    <span>Export Markdown (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportConversationAsJson(activeConversation);
                      setExportMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-left text-[#17211D] dark:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-[#B8860B] dark:text-[#D4AF37]" />
                    <span>Export JSON (.json)</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeConversation && activeConversation.messages.length > 0 && (
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-white/10 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Clear conversation messages"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Clear</span>
            </button>
          )}

          <Link
            to="/settings"
            className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors"
            aria-label="Open settings"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </Link>
        </div>
      </header>

      {/* Scrollable Chat Messages / Welcome View */}
      <main
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto relative"
      >
        {!hasMessages ? (
          <PromptCards
            userName={settings.profile.name}
            onSelectPrompt={(prompt) => void handleSend(prompt, [])}
          />
        ) : (
          <div className="w-full max-w-3xl mx-auto px-4 py-6 space-y-6">
            {displayedMessages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                disabled={isStreaming}
                onEditAndRegenerate={(id, content) =>
                  void editAndRegenerate(id, content)
                }
                onRegenerate={(id) => void regenerateResponse(id)}
              />
            ))}

            {isStreaming && (
              <MessageBubble
                message={{
                  id: 'streaming-assistant',
                  role: 'assistant',
                  content: streamingContent,
                  createdAt: new Date().toISOString(),
                  model: streamingModel || selectedModelId,
                }}
                isStreaming
                isWaitingForFirstToken={isWaitingForFirstToken}
                disabled
                onEditAndRegenerate={() => undefined}
                onRegenerate={() => undefined}
              />
            )}
          </div>
        )}

        {showScrollBottom && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="fixed bottom-32 right-6 z-20 inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-black/12 dark:border-white/12 bg-white dark:bg-[#151D19] text-xs font-medium text-[#17211D] dark:text-[#F8FAFC] shadow-md hover:border-[#059669] dark:hover:border-[#10B981] transition-colors cursor-pointer"
            aria-label="Scroll to latest message"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>Latest</span>
          </button>
        )}
      </main>

      {/* Error Alert */}
      {chatError && (
        <div className="w-full max-w-3xl mx-auto px-4 mb-1">
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{chatError}</span>
            </div>
            <button
              type="button"
              onClick={() => setChatError(null)}
              className="p-0.5 hover:opacity-75 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Message Input */}
      <footer className="shrink-0">
        <ChatInput
          isStreaming={isStreaming}
          disabled={modelsLoading && models.length === 0}
          supportsDocumentContext={
            selectedModelInfo?.supportsDocumentContext ?? true
          }
          onSend={(text, attachments) => void handleSend(text, attachments)}
          onStop={stopGenerating}
        />
      </footer>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear conversation messages?"
        description="This removes all messages from the current chat while keeping the conversation in your sidebar."
        confirmLabel="Clear messages"
        destructive
        onConfirm={() => {
          setConfirmClearOpen(false);
          if (activeConversation) {
            void clearConversation(activeConversation.id);
          }
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
