import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';

function extractTextFromNode(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join('');
  }
  if (node && typeof node === 'object' && 'props' in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return extractTextFromNode(props?.children);
  }
  return '';
}

interface CodeBlockProps {
  children?: ReactNode;
  language?: string;
}

export function CodeBlock({ children, language }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const codeText = extractTextFromNode(children).replace(/\n$/, '');
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-black/10 dark:border-white/10 bg-[#F1F5F3] dark:bg-[#0B0F0E]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-black/8 dark:border-white/8 bg-black/[0.025] dark:bg-white/[0.03]">
        <span className="text-xs font-mono text-[#64748B] dark:text-[#94A3B8] lowercase">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#17211D] dark:hover:text-[#F8FAFC] transition-colors cursor-pointer whitespace-nowrap"
          aria-label="Copy code block"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#10B981]" />
              <span className="text-[#059669] dark:text-[#10B981]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono">
        {children}
      </pre>
    </div>
  );
}
