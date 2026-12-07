import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  MessageSquare,
  Moon,
  PanelLeftClose,
  Pencil,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { Conversation } from '../types/chat';
import { ConfirmDialog } from './ConfirmDialog';
import { UrakLogo } from './UrakLogo';

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
}

function groupConversationsByDate(items: Conversation[]) {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const oneDay = 86_400_000;

  const groups: Array<{ label: string; items: Conversation[] }> = [
    { label: 'Today', items: [] },
    { label: 'Yesterday', items: [] },
    { label: 'Previous 7 Days', items: [] },
    { label: 'Older', items: [] },
  ];

  for (const conv of items) {
    const ts = new Date(conv.updatedAt).getTime();
    if (ts >= startOfToday) {
      groups[0].items.push(conv);
    } else if (ts >= startOfToday - oneDay) {
      groups[1].items.push(conv);
    } else if (ts >= startOfToday - oneDay * 7) {
      groups[2].items.push(conv);
    } else {
      groups[3].items.push(conv);
    }
  }

  return groups.filter((g) => g.items.length > 0);
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
}: SidebarProps) {
  const {
    conversations,
    activeId,
    settings,
    toggleTheme,
    renameConversation,
    deleteConversation,
  } = useAppContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)),
    );
  }, [conversations, searchQuery]);

  const grouped = useMemo(
    () => groupConversationsByDate(filteredConversations),
    [filteredConversations],
  );

  const initials = useMemo(() => {
    const parts = settings.profile.name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }, [settings.profile.name]);

  const startRename = (conv: Conversation) => {
    setEditingId(conv.id);
    setEditingTitle(conv.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      void renameConversation(editingId, editingTitle.trim());
    }
    setEditingId(null);
    setEditingTitle('');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full w-[276px] bg-[#FFFFFF] dark:bg-[#111816] border-r border-black/8 dark:border-white/8 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 h-14 border-b border-black/6 dark:border-white/6 shrink-0">
        <Link
          to="/"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 min-w-0"
        >
          <UrakLogo size={28} />
          <span className="font-display font-bold text-[17px] tracking-tight text-[#17211D] dark:text-[#F8FAFC] whitespace-nowrap">
            UrakChat
          </span>
        </Link>

        <button
          type="button"
          onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
          className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
          aria-label="Collapse sidebar"
        >
          {mobileOpen ? (
            <X className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* New Chat & Search */}
      <div className="p-3 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#042218] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
        >
          <Plus className="w-4 h-4 stroke-[2.25]" />
          <span>New Chat</span>
        </button>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            className="w-full pl-8 pr-7 py-2 text-xs rounded-lg bg-[#F1F5F3] dark:bg-[#151D19] border border-black/8 dark:border-white/8 text-[#17211D] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#64748B] hover:text-[#17211D] dark:hover:text-[#F8FAFC] cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* History List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-3 space-y-4">
        {grouped.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {searchQuery
                ? 'No matching conversations found.'
                : 'Your conversation history will appear here.'}
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = conv.id === activeId;
                  const isEditing = editingId === conv.id;

                  return (
                    <div
                      key={conv.id}
                      className={`group relative flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                        isActive
                          ? 'bg-[#F1F5F3] dark:bg-[#151D19] text-[#17211D] dark:text-[#F8FAFC] border border-black/8 dark:border-white/10 font-medium'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-[#17211D] dark:hover:text-[#F8FAFC] border border-transparent'
                      }`}
                    >
                      {isActive ? (
                        <span
                          className="w-1 h-4 rounded-full bg-[#B8860B] dark:bg-[#D4AF37] shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-60" />
                      )}

                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1 min-w-0">
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename();
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            autoFocus
                            className="w-full px-1.5 py-0.5 text-xs rounded bg-black/5 dark:bg-white/10 text-[#17211D] dark:text-[#F8FAFC] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={commitRename}
                            className="p-1 text-[#059669] dark:text-[#10B981] cursor-pointer"
                            aria-label="Save title"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectConversation(conv.id);
                              onCloseMobile();
                            }}
                            className="flex-1 text-left truncate cursor-pointer"
                            title={conv.title}
                          >
                            {conv.title}
                          </button>

                          <div
                            className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
                              isActive
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                startRename(conv);
                              }}
                              className="p-1 rounded hover:bg-black/8 dark:hover:bg-white/10 text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] cursor-pointer"
                              aria-label="Rename conversation"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteTargetId(conv.id);
                              }}
                              className="p-1 rounded hover:bg-red-500/12 text-[#64748B] dark:text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                              aria-label="Delete conversation"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Bottom Profile & Settings */}
      <div className="p-3 border-t border-black/8 dark:border-white/8 bg-[#F8FAFC]/80 dark:bg-[#0E1412] shrink-0">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/settings"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 min-w-0 flex-1 p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/6 transition-colors text-left"
          >
            <div className="w-8 h-8 rounded-full bg-[#059669]/15 dark:bg-[#10B981]/20 border border-[#B8860B]/60 dark:border-[#D4AF37]/60 flex items-center justify-center text-xs font-display font-bold text-[#059669] dark:text-[#10B981] shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#17211D] dark:text-[#F8FAFC] truncate">
                {settings.profile.name}
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                {settings.profile.role}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
              aria-label="Toggle color theme"
              title={`Theme: ${settings.theme}`}
            >
              {settings.theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>
            <Link
              to="/settings"
              onClick={onCloseMobile}
              className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete conversation?"
        description="This permanently deletes the selected conversation and its history from storage."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTargetId) {
            void deleteConversation(deleteTargetId);
          }
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );

  return (
    <>
      <aside
        className={`hidden md:block shrink-0 transition-[width,opacity] duration-200 overflow-hidden ${
          collapsed ? 'w-0 opacity-0 pointer-events-none' : 'w-[276px] opacity-100'
        }`}
        aria-hidden={collapsed}
      >
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
