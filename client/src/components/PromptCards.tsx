import { motion } from 'motion/react';
import { UrakLogo } from './UrakLogo';

interface PromptCardsProps {
  userName: string;
  onSelectPrompt: (prompt: string) => void;
}

const SUGGESTIONS = [
  {
    title: 'Design a scalable API',
    prompt:
      'Design a REST API rate-limiting and error-handling strategy in Node.js and Express with clear TypeScript examples.',
  },
  {
    title: 'Summarize a PDF or TXT',
    prompt:
      'Explain what kinds of insights, structured summaries, and action items you can extract once I attach a PDF or TXT document.',
  },
  {
    title: 'Debug complex code',
    prompt:
      'Walk through a systematic checklist for diagnosing memory leaks and hanging SSE streams in Express + React apps.',
  },
  {
    title: 'Draft a clear specification',
    prompt:
      'Help me write a concise architectural decision record (ADR) template with context, options considered, and trade-offs.',
  },
];

export function PromptCards({ userName, onSelectPrompt }: PromptCardsProps) {
  const firstName = userName.trim().split(/\s+/)[0] || 'there';

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-4 py-10">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-2xl text-center space-y-8"
      >
        <div className="flex flex-col items-center gap-3.5">
          <UrakLogo size={50} />
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#17211D] dark:text-[#F8FAFC] text-balance">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-[#64748B] dark:text-[#94A3B8] max-w-md">
            Ask Gemini anything, stream code and Markdown responses, or attach PDF and TXT documents as context.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          {SUGGESTIONS.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group p-4 rounded-xl border border-black/10 dark:border-white/10 bg-[#F1F5F3]/70 dark:bg-[#151D19] hover:border-[#059669]/55 dark:hover:border-[#10B981]/55 transition-colors cursor-pointer"
            >
              <div className="font-display text-sm font-semibold text-[#17211D] dark:text-[#F8FAFC] group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors">
                {item.title}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8] line-clamp-2">
                {item.prompt}
              </p>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
