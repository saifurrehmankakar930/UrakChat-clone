import type { AppSettings, Conversation } from '../types/chat';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'urakchat-conversation'
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportConversationAsMarkdown(conversation: Conversation) {
  const lines: string[] = [
    `# ${conversation.title}`,
    '',
    `Exported from UrakChat · ${new Date(conversation.updatedAt).toLocaleString()}`,
    '',
    '---',
    '',
  ];

  for (const msg of conversation.messages) {
    const author =
      msg.role === 'user'
        ? 'You'
        : `UrakChat${msg.model ? ` (${msg.model})` : ''}`;
    lines.push(`### ${author}`);
    if (msg.attachments && msg.attachments.length > 0) {
      lines.push(
        `Attachments: ${msg.attachments.map((a) => a.name).join(', ')}`,
      );
      lines.push('');
    }
    lines.push(msg.content);
    lines.push('');
  }

  const blob = new Blob([lines.join('\n')], {
    type: 'text/markdown;charset=utf-8',
  });
  triggerDownload(blob, `${slugify(conversation.title)}.md`);
}

export function exportConversationAsJson(conversation: Conversation) {
  const blob = new Blob([JSON.stringify(conversation, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `${slugify(conversation.title)}.json`);
}

export function exportAllUserData(
  conversations: Conversation[],
  settings: AppSettings,
) {
  const payload = {
    application: 'UrakChat',
    exportedAt: new Date().toISOString(),
    settings,
    conversations,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  triggerDownload(blob, `urakchat-backup-${new Date().toISOString().slice(0, 10)}.json`);
}
