import { Package } from 'lucide-react';
import { cn } from '@/lib/utils';

export function LoadingScreen({
  label = 'Loading…',
  sublabel = 'Preparing dispatch workspace',
  compact = false,
  className,
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'sp-route-enter flex w-full items-center justify-center px-4',
        compact ? 'py-16' : 'min-h-[60vh] py-12',
        className
      )}
    >
      <div className="sp-surface-card flex w-full max-w-[360px] flex-col items-center rounded-[12px] border border-[#D8E0DB] bg-white px-6 py-7 text-center">
        <div className="relative flex items-center justify-center">
          <progress aria-label={label} className="sp-spinner" />
          <span
            aria-hidden="true"
            className="absolute flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#1F2925] text-white"
          >
            <Package className="h-3.5 w-3.5" />
          </span>
        </div>

        <p className="mt-4 text-sm font-semibold text-[#1F2925]">{label}</p>
        {sublabel && <p className="mt-1 text-xs text-[#58645E]">{sublabel}</p>}
      </div>
    </div>
  );
}
