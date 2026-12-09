import type { LucideIcon } from 'lucide-react';
import { HelpCircle } from 'lucide-react';
import { useState } from 'react';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="clay-card p-10 text-center space-y-4">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBEAF5] text-[#7865D9] shadow-inner">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <div className="space-y-1.5 max-w-md mx-auto">
        <h3 className="font-display text-base font-semibold text-[#25243A]">{title}</h3>
        <p className="text-sm text-[#77758D] leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onAction}
            className="clay-btn-primary px-5 py-2.5 text-sm font-medium whitespace-nowrap"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function TooltipHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((p) => !p)}
        aria-label="Help information"
        className="rounded-full p-0.5 text-[#77758D] hover:text-[#7865D9] transition-colors"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-64 clay-card px-3.5 py-2.5 text-xs text-[#25243A] leading-relaxed pointer-events-none"
        >
          {text}
        </span>
      )}
    </span>
  );
}
