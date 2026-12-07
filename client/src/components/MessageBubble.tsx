import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import {
  Check,
  Copy,
  FileText,
  Pencil,
  RotateCcw,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { formatBytes } from '../utils/export';
import { CodeBlock } from './CodeBlock';
import { UrakLogo } from './UrakLogo';

const sanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    code: [
      ...(defaultSchema.attributes?.code ?? []),
      ['className', /^language-/, /^hljs/],
    ],
    span: [
      ...(defaultSchema.attributes?.span ?? []),
      ['className', /^hljs-/],
    ],
    pre: [...(defaultSchema.attributes?.pre ?? []), ['className']],
  },
};

interface MessageBubbleProps {
  message: ChatMessage;
  isStreaming?: boolean;
  isWaitingForFirstToken?: boolean;
  disabled?: boolean;
  onEditAndRegenerate: (messageId: string, newContent: string) => void;
  onRegenerate: (messageId: string) => void;
}

export function MessageBubble({
  message,
  isStreaming = false,
  isWaitingForFirstToken = false,
  disabled = false,
  onEditAndRegenerate,
  onRegenerate,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSaveEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setEditing(false);
    onEditAndRegenerate(message.id, trimmed);
  };

  if (message.role === 'user') {
    return (
      <div className="group flex flex-col items-end">
        <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl bg-[#F1F5F3] dark:bg-[#151D19] border border-black/8 dark:border-white/9 px-4 py-3 text-[15px] leading-relaxed text-[#17211D] dark:text-[#F8FAFC]">
          {message.attachments && message.attachments.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-2 pb-2 border-b border-black/8 dark:border-white/8">
              {message.attachments.map((att) => (
                <div
                  key={att.id}
                  className="inline-flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]"
                >
                  <FileText className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981] shrink-0" />
                  <span className="font-medium text-[#17211D] dark:text-[#F8FAFC] truncate max-w-[180px]">
                    {att.name}
                  </span>
                  <span className="tabular-nums">· {formatBytes(att.size)}</span>
                </div>
              ))}
            </div>
          )}

          {editing ? (
            <div className="space-y-2.5 min-w-[260px] sm:min-w-[380px]">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    handleSaveEdit();
                  } else if (e.key === 'Escape') {
                    setEditing(false);
                    setDraft(message.content);
                  }
                }}
                rows={3}
                autoFocus
                className="w-full rounded-xl bg-white dark:bg-[#0B0F0E] border border-black/15 dark:border-white/15 px-3 py-2 text-sm text-[#17211D] dark:text-[#F8FAFC] focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981] resize-y"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setDraft(message.content);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-black/10 dark:border-white/10 text-[#64748B] dark:text-[#94A3B8] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={!draft.trim()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#042218] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <span>Save &amp; Regenerate</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="whitespace-pre-wrap break-words">{message.content}</div>
          )}
        </div>

        {!editing && (
          <div className="mt-1.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
              aria-label="Copy message"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setDraft(message.content);
                setEditing(true);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Edit message"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="group flex items-start gap-3.5">
      <div className="mt-0.5 shrink-0">
        <UrakLogo size={28} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <span className="font-display font-semibold text-[#17211D] dark:text-[#F8FAFC]">
            UrakChat
          </span>
          {message.model && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[260px]">{message.model}</span>
            </>
          )}
        </div>

        {isWaitingForFirstToken && !message.content ? (
          <div
            className="flex items-center gap-2 py-2 text-sm text-[#64748B] dark:text-[#94A3B8]"
            role="status"
            aria-label="Generating Gemini response"
          >
            <span className="inline-flex gap-1 items-center">
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-[#10B981] animate-bounce [animation-delay:-0.3s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] dark:bg-[#10B981] animate-bounce [animation-delay:-0.15s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#B8860B] dark:bg-[#D4AF37] animate-bounce" />
            </span>
            <span className="text-xs">Thinking...</span>
          </div>
        ) : (
          <div className="text-[15px] leading-[1.68] text-[#17211D] dark:text-[#F8FAFC] break-words">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[
                [rehypeHighlight, { ignoreMissing: true }],
                [rehypeSanitize, sanitizeSchema],
              ]}
              components={{
                h1: ({ children }) => (
                  <h1 className="font-display text-xl font-bold mt-5 mb-2.5 tracking-tight">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="font-display text-lg font-semibold mt-5 mb-2 tracking-tight">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="font-display text-base font-semibold mt-4 mb-1.5">
                    {children}
                  </h3>
                ),
                p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
                ul: ({ children }) => (
                  <ul className="list-disc pl-5 mb-3 space-y-1.5 marker:text-[#059669] dark:marker:text-[#10B981]">
                    {children}
                  </ul>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal pl-5 mb-3 space-y-1.5 marker:text-[#059669] dark:marker:text-[#10B981] marker:font-medium">
                    {children}
                  </ol>
                ),
                li: ({ children }) => <li className="pl-0.5">{children}</li>,
                a: ({ href, children }) => {
                  const safeHref =
                    href && /^(https?:|mailto:|\/|#)/i.test(href) ? href : undefined;
                  return (
                    <a
                      href={safeHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#059669] dark:text-[#10B981] underline underline-offset-2 decoration-emerald-500/40 hover:decoration-emerald-500 transition-colors"
                    >
                      {children}
                    </a>
                  );
                },
                blockquote: ({ children }) => (
                  <blockquote className="my-3 rounded-lg border border-black/10 dark:border-white/10 bg-[#F1F5F3] dark:bg-[#151D19] px-4 py-2.5 text-[#64748B] dark:text-[#94A3B8]">
                    {children}
                  </blockquote>
                ),
                hr: () => (
                  <hr className="my-5 border-black/10 dark:border-white/10" />
                ),
                table: ({ children }) => (
                  <div className="my-4 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
                    <table className="w-full text-left text-sm border-collapse">
                      {children}
                    </table>
                  </div>
                ),
                thead: ({ children }) => (
                  <thead className="bg-[#F1F5F3] dark:bg-[#151D19] border-b border-black/10 dark:border-white/10 font-medium">
                    {children}
                  </thead>
                ),
                th: ({ children }) => (
                  <th className="px-3.5 py-2 text-xs font-semibold">
                    {children}
                  </th>
                ),
                td: ({ children }) => (
                  <td className="px-3.5 py-2 border-t border-black/6 dark:border-white/6 text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {children}
                  </td>
                ),
                pre: ({ children }) => {
                  let language = '';
                  if (
                    children &&
                    typeof children === 'object' &&
                    'props' in children
                  ) {
                    const codeClass = (
                      children as { props?: { className?: string } }
                    ).props?.className;
                    const match = codeClass?.match(/language-([a-zA-Z0-9_-]+)/);
                    if (match) language = match[1];
                  }
                  return <CodeBlock language={language}>{children}</CodeBlock>;
                },
                code: ({ className, children, ...props }) => {
                  const isBlock = Boolean(
                    className && /language-|hljs/.test(className),
                  );
                  if (isBlock) {
                    return (
                      <code className={className} {...props}>
                        {children}
                      </code>
                    );
                  }
                  return (
                    <code
                      className="px-1.5 py-0.5 rounded-md text-[13px] font-mono bg-black/[0.06] dark:bg-white/[0.08] text-[#059669] dark:text-[#10B981]"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
            {isStreaming && (
              <span
                className="inline-block w-2 h-4 ml-1 align-middle bg-[#059669] dark:bg-[#10B981] animate-pulse rounded-xs"
                aria-hidden="true"
              />
            )}
          </div>
        )}

        {!isStreaming && message.content && (
          <div className="mt-2.5 flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 transition-colors cursor-pointer"
              aria-label="Copy response"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" />
                  <span className="text-[#059669] dark:text-[#10B981]">
                    Copied
                  </span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={disabled}
              onClick={() => onRegenerate(message.id)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-40 transition-colors cursor-pointer"
              aria-label="Regenerate response"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Regenerate</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
