import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ToastItem, ToastType } from '../../context/ValidatorContext';

interface ClayToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ClayToastContainer({ toasts, onDismiss }: ClayToastContainerProps) {
  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const config: Record<
            ToastType,
            { iconColor: string; accentBg: string; Icon: typeof CheckCircle2 }
          > = {
            success: {
              iconColor: 'text-[#1F6B4E]',
              accentBg: 'bg-[#70B99A]/20',
              Icon: CheckCircle2,
            },
            error: {
              iconColor: 'text-rose-700',
              accentBg: 'bg-rose-100',
              Icon: AlertCircle,
            },
            info: {
              iconColor: 'text-[#5A48B8]',
              accentBg: 'bg-[#A69AEF]/25',
              Icon: Info,
            },
          };
          const { iconColor, accentBg, Icon } = config[toast.type];

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto clay-card px-4 py-3 flex items-center gap-3"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${accentBg} ${iconColor}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="flex-1 text-xs sm:text-sm font-medium text-[#25243A] leading-snug">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-lg p-1.5 text-[#77758D] hover:bg-[#EBEAF5] hover:text-[#25243A] transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
