import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import {
  AlertCircle,
  ArrowUp,
  FileText,
  Loader2,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import { uploadDocument } from '../services/api';
import type { AttachmentContext } from '../types/chat';
import { formatBytes } from '../utils/export';

interface ChatInputProps {
  isStreaming: boolean;
  disabled?: boolean;
  supportsDocumentContext?: boolean;
  onSend: (text: string, attachments: AttachmentContext[]) => void;
  onStop: () => void;
}

const MAX_CLIENT_BYTES = 5 * 1024 * 1024;

export function ChatInput({
  isStreaming,
  disabled = false,
  supportsDocumentContext = true,
  onSend,
  onStop,
}: ChatInputProps) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<AttachmentContext[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  };

  const handleSubmit = () => {
    if (isStreaming || uploading || disabled) return;
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    onSend(trimmed, attachments);
    setText('');
    setAttachments([]);
    setUploadError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);

    if (file.size > MAX_CLIENT_BYTES) {
      setUploadError(
        `"${file.name}" is ${formatBytes(file.size)}, exceeding the 5 MB limit.`,
      );
      return;
    }

    if (attachments.length >= 5) {
      setUploadError('You can attach up to 5 documents per message.');
      return;
    }

    setUploading(true);
    try {
      const parsed = await uploadDocument(file);
      setAttachments((prev) => [...prev, parsed]);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Could not read this file. Please upload a valid PDF or TXT file.',
      );
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const canSend =
    !isStreaming &&
    !uploading &&
    !disabled &&
    (text.trim().length > 0 || attachments.length > 0);

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pb-4 pt-2">
      {uploadError && (
        <div
          role="alert"
          className="mb-2.5 flex items-start justify-between gap-3 rounded-xl border border-red-500/25 bg-red-500/8 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{uploadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="p-0.5 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss upload error"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-black/12 dark:border-white/12 bg-white dark:bg-[#151D19] shadow-sm focus-within:border-[#059669] dark:focus-within:border-[#10B981] transition-colors">
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3 pb-1">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-2 rounded-lg border border-black/10 dark:border-white/10 bg-[#F1F5F3] dark:bg-[#111816] px-2.5 py-1.5 text-xs"
              >
                <FileText className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981] shrink-0" />
                <span className="font-medium text-[#17211D] dark:text-[#F8FAFC] truncate max-w-[160px]">
                  {att.name}
                </span>
                <span className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {formatBytes(att.size)}
                  {att.truncated ? ' · excerpt' : ''}
                </span>
                <button
                  type="button"
                  onClick={() => removeAttachment(att.id)}
                  className="p-0.5 rounded hover:bg-black/8 dark:hover:bg-white/10 text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
                  aria-label={`Remove ${att.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            resizeTextarea();
          }}
          onKeyDown={handleKeyDown}
          rows={2}
          disabled={disabled}
          placeholder="Message UrakChat, or attach a PDF / TXT document..."
          aria-label="Message input"
          className="w-full bg-transparent px-4 pt-3.5 pb-2 text-[15px] leading-relaxed text-[#17211D] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none resize-none max-h-[220px]"
        />

        <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,application/pdf,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={
                isStreaming ||
                uploading ||
                disabled ||
                !supportsDocumentContext
              }
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] hover:bg-black/5 dark:hover:bg-white/6 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
              title={
                supportsDocumentContext
                  ? 'Attach PDF or TXT file (max 5 MB)'
                  : 'Selected model has limited context for document uploads'
              }
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#059669] dark:text-[#10B981]" />
              ) : (
                <Paperclip className="w-4 h-4" />
              )}
              <span>{uploading ? 'Reading file...' : 'Attach PDF / TXT'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              Enter to send · Shift+Enter for newline
            </span>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#17211D] dark:bg-[#F8FAFC] text-white dark:text-[#0B0F0E] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                aria-label="Stop generating"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSend}
                onClick={handleSubmit}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#042218] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                aria-label="Send message"
              >
                <ArrowUp className="w-4 h-4 stroke-[2.5]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
