import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { UrakLogo } from '../components/UrakLogo';

export function NotFound() {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4 bg-[#F8FAFC] dark:bg-[#0B0F0E] text-[#17211D] dark:text-[#F8FAFC]">
      <div className="max-w-md text-center space-y-5">
        <div className="flex justify-center">
          <UrakLogo size={44} />
        </div>
        <h1 className="font-display text-2xl font-bold">Page not found</h1>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
          The page you requested does not exist or may have been moved.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] dark:bg-[#10B981] dark:hover:bg-[#34D399] text-white dark:text-[#042218] text-sm font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to UrakChat</span>
        </Link>
      </div>
    </div>
  );
}
