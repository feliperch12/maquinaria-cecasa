import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import type { ToastType } from '../../types';

const TOAST_STYLES: Record<
  ToastType,
  { border: string; iconColor: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    border: 'border-[#499443]/40',
    iconColor: 'text-[#499443]',
    Icon: CheckCircle2,
  },
  error: {
    border: 'border-[#C62828]/45',
    iconColor: 'text-[#C62828] dark:text-[#FCA5A5]',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-[#D97706]/45',
    iconColor: 'text-[#D97706]',
    Icon: AlertCircle,
  },
  info: {
    border: 'border-[#176180]/45 dark:border-[#1E7A9E]/45',
    iconColor: 'text-[#176180] dark:text-[#38BDF8]',
    Icon: Info,
  },
};

export function ToastContainer(): React.JSX.Element | null {
  const { toasts, dismissToast } = useAppContext();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      aria-label="Notificaciones"
      className="fixed right-4 bottom-4 z-[60] flex w-full max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const meta = TOAST_STYLES[toast.type];
        const Icon = meta.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-xl border bg-[#FFFFFF] p-3.5 text-xs dark:bg-[#121826] ${meta.border}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconColor}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[#26292B] dark:text-[#F1F5F9]">
                {toast.title}
              </p>
              {toast.description ? (
                <p className="mt-0.5 text-[#58595B] dark:text-[#94A3B8]">
                  {toast.description}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Cerrar notificación"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[#58595B] transition-colors hover:bg-[#EDF4F8] dark:text-[#94A3B8] dark:hover:bg-[#192234]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
